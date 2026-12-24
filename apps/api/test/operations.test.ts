// Operations against Postgres: merge / split / process, R1, R2, R6, holder rules, concurrency.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import fc from 'fast-check';
import { v7 as uuidv7 } from 'uuid';
import { beforeAll, describe, expect, it } from 'vitest';
import { ZodError } from 'zod';

import '../src/modules/index.js';
import { getCommand } from '../src/core/command/registry.js';
import { runCommand, runQuery } from '../src/core/command/runner.js';
import { AppError } from '../src/core/errors/AppError.js';
import { lockStats, resetLockStats } from '../src/core/metrics/lockTiming.js';
import { prisma } from '../src/db/prisma.js';
import { withTx } from '../src/db/tx.js';

import type { Ctx } from '../src/core/command/types.js';
import type { Role } from '../src/generated/prisma/enums.js';

const DB_RUNS = Number(process.env.PROP_DB_RUNS ?? 15);

interface Actor {
  orgId: string;
  userId: string;
}

let materialId: string;
let seq = 0;

async function newActor(): Promise<Actor> {
  const userId = uuidv7();
  await prisma.user.create({
    data: { id: userId, name: 'Op Tester', email: `op-${userId}@test.local` },
  });
  const orgId = uuidv7();
  await prisma.organization.create({
    data: {
      id: orgId,
      slug: `op-${orgId}`,
      name: 'Processor',
      kinds: ['PROCESSOR'],
      createdBy: userId,
    },
  });
  return { orgId, userId };
}

function ctxOf(a: Actor, roles: Role[] = ['PROCESSOR']): Ctx {
  return {
    requestId: uuidv7(),
    user: { id: a.userId, name: 'Op Tester', locale: 'en' },
    orgId: a.orgId,
    roles,
    isSandbox: false,
    via: 'UI',
  };
}

async function makeLot(a: Actor, qtyG: bigint, over: Record<string, unknown> = {}) {
  return prisma.lot.create({
    data: {
      id: uuidv7(),
      code: `LOT-T-${String(++seq).padStart(6, '0')}-${uuidv7().slice(-4)}`,
      holderOrgId: a.orgId,
      originOrgId: a.orgId,
      materialId,
      form: 'FRESH',
      qtyG,
      initialQtyG: qtyG,
      status: 'ACTIVE',
      originType: 'SOURCE',
      declaredBy: a.userId,
      ...over,
    },
  });
}

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return 'OK';
  } catch (e) {
    if (e instanceof AppError) return e.code;
    // Input validation (zod) is E_VALIDATION over HTTP; the error handler maps it the same way.
    if (e instanceof ZodError) return 'E_VALIDATION';
    return `OTHER:${String(e)}`;
  }
}

const qtyOf = async (id: string) => (await prisma.lot.findUniqueOrThrow({ where: { id } })).qtyG;

beforeAll(async () => {
  materialId = (
    await prisma.material.create({
      data: {
        id: uuidv7(),
        botanicalName: `Withania operatio${uuidv7().slice(-6)}`,
        plantPart: 'ROOT',
      },
    })
  ).id;
});

describe('merge', () => {
  it('consumes whole inputs into one DERIVED lot with lineage edges and exact audit', async () => {
    const a = await newActor();
    const [x, y] = [await makeLot(a, 60_000n), await makeLot(a, 40_000n)];
    const res = await runCommand('operation.merge', { lotIds: [x.id, y.id] }, ctxOf(a));
    const out = res.data as {
      operation: { id: string };
      outputs: { lotId: string; qtyKg: string; code: string }[];
    };
    expect(out.outputs).toEqual([expect.objectContaining({ qtyKg: '100.000' })]);
    expect(out.outputs[0]?.code).toMatch(/^LOT-\d{4}-\d{6}$/);

    const child = await prisma.lot.findUniqueOrThrow({
      where: { id: out.outputs[0]?.lotId ?? '' },
    });
    expect(child).toMatchObject({
      originType: 'DERIVED',
      status: 'ACTIVE',
      qtyG: 100_000n,
      initialQtyG: 100_000n,
    });
    // lot.list reports the number of distinct inputs for DERIVED rows (screen 07 Origin column).
    const list = (await runQuery('lot.list', { q: out.outputs[0]?.code ?? '' }, ctxOf(a))).data as {
      inputCounts: Record<string, number>;
    };
    expect(list.inputCounts[child.id]).toBe(2);
    // lot.summary: the merged child is the only active lot; the consumed inputs no longer count.
    const sum = (await runQuery('lot.summary', {}, ctxOf(a))).data as {
      onHandG: string;
      active: number;
      flagged: number;
    };
    expect(sum).toMatchObject({ onHandG: '100000', active: 1, flagged: 0 });
    // lot.records: the consumed input's own ledger balances (declared 60 kg → merged 60 kg, 0 on hand).
    const rec = (await runQuery('lot.records', { lotId: x.id }, ctxOf(a))).data as {
      ledger: {
        inG: string;
        inKind: string;
        onHandG: string;
        lines: { kind: string; category: string; g: string }[];
      };
    };
    expect(rec.ledger).toMatchObject({ inG: '60000', inKind: 'DECLARED', onHandG: '0' });
    expect(rec.ledger.lines).toEqual([{ kind: 'output', category: 'MERGE', g: '60000' }]);
    for (const id of [x.id, y.id]) {
      expect(await prisma.lot.findUniqueOrThrow({ where: { id } })).toMatchObject({
        qtyG: 0n,
        status: 'DEPLETED',
      });
    }
    const edges = await prisma.lineageEdge.findMany({ where: { childLotId: child.id } });
    expect(edges.map((e) => e.qtyG).sort()).toEqual([40_000n, 60_000n]);
    // R7: one audit event per affected entity: the operation, 2 inputs, 1 output.
    expect(res.receipt.auditIds).toHaveLength(4);
  });
});

describe('split', () => {
  it('keeps the remainder; splitting everything depletes the input', async () => {
    const a = await newActor();
    const lot = await makeLot(a, 10_000n);
    await runCommand('operation.split', { lotId: lot.id, outputsKg: ['3', '2'] }, ctxOf(a));
    expect(await prisma.lot.findUniqueOrThrow({ where: { id: lot.id } })).toMatchObject({
      qtyG: 5_000n,
      status: 'ACTIVE',
    });
    await runCommand('operation.split', { lotId: lot.id, outputsKg: ['5'] }, ctxOf(a));
    expect(await prisma.lot.findUniqueOrThrow({ where: { id: lot.id } })).toMatchObject({
      qtyG: 0n,
      status: 'DEPLETED',
    });
    expect(await prisma.lineageEdge.count({ where: { parentLotId: lot.id } })).toBe(3);
  });
});

describe('process', () => {
  it('R2-balanced output with losses; edges allocate the output by input share and sum exactly', async () => {
    const a = await newActor();
    const [x, y] = [await makeLot(a, 120_000n), await makeLot(a, 80_000n)];
    const res = await runCommand(
      'operation.process',
      {
        inputs: [
          { lotId: x.id, qtyKg: '120' },
          { lotId: y.id, qtyKg: '80' },
        ],
        steps: ['DRY', 'GRIND'],
        outputForm: 'POWDER',
        outputKg: '170',
        losses: [
          { category: 'MOISTURE', qtyKg: '29.5' },
          { category: 'DUST', qtyKg: '0.5' },
        ],
      },
      ctxOf(a),
    );
    const out = res.data as {
      operation: { id: string };
      outputs: { lotId: string; form: string }[];
      balance: { diffG: string };
    };
    expect(out.balance.diffG).toBe('0');
    expect(out.outputs[0]?.form).toBe('POWDER');
    const edges = await prisma.lineageEdge.findMany({
      where: { operationId: out.operation.id },
      orderBy: { qtyG: 'desc' },
    });
    expect(edges.map((e) => e.qtyG)).toEqual([102_000n, 68_000n]);
    const losses = await prisma.operationLoss.findMany({
      where: { operationId: out.operation.id },
    });
    expect(losses.reduce((s, l) => s + l.qtyG, 0n)).toBe(30_000n);
    const op = await prisma.operation.findUniqueOrThrow({ where: { id: out.operation.id } });
    expect(op.processSteps).toEqual(['DRY', 'GRIND']);
  });

  it('partial inputs leave the rest in the input lot', async () => {
    const a = await newActor();
    const lot = await makeLot(a, 100_000n);
    await runCommand(
      'operation.process',
      {
        inputs: [{ lotId: lot.id, qtyKg: '40' }],
        steps: ['CLEAN'],
        outputForm: 'FRESH',
        outputKg: '39',
        losses: [{ category: 'FOREIGN_MATTER', qtyKg: '1' }],
      },
      ctxOf(a),
    );
    expect(await qtyOf(lot.id)).toBe(60_000n);
  });
});

describe('rule violations leave the database unchanged', () => {
  it('R1: over-consume → E_QTY_EXCEEDS_AVAILABLE', async () => {
    const a = await newActor();
    const lot = await makeLot(a, 10_000n);
    expect(
      await codeOf(
        runCommand('operation.split', { lotId: lot.id, outputsKg: ['6', '4.001'] }, ctxOf(a)),
      ),
    ).toBe('E_QTY_EXCEEDS_AVAILABLE');
    expect(
      await codeOf(
        runCommand(
          'operation.process',
          {
            inputs: [{ lotId: lot.id, qtyKg: '10.001' }],
            steps: ['DRY'],
            outputForm: 'DRIED_WHOLE',
            outputKg: '10.001',
          },
          ctxOf(a),
        ),
      ),
    ).toBe('E_QTY_EXCEEDS_AVAILABLE');
    expect(await qtyOf(lot.id)).toBe(10_000n);
  });

  it('R2: unbalanced → E_MASS_BALANCE with diffG', async () => {
    const a = await newActor();
    const lot = await makeLot(a, 100_000n);
    try {
      await runCommand(
        'operation.process',
        {
          inputs: [{ lotId: lot.id, qtyKg: '100' }],
          steps: ['DRY'],
          outputForm: 'DRIED_WHOLE',
          outputKg: '80',
          losses: [{ category: 'MOISTURE', qtyKg: '19.999' }],
        },
        ctxOf(a),
      );
      expect.unreachable();
    } catch (e) {
      expect((e as AppError).code).toBe('E_MASS_BALANCE');
      expect((e as AppError).details).toMatchObject({ diffG: '1' });
    }
    expect(await qtyOf(lot.id)).toBe(100_000n);
    expect(await prisma.operation.count({ where: { orgId: a.orgId } })).toBe(0);
  });

  it.each(['DRAFT', 'QUARANTINED', 'REJECTED', 'DEPLETED', 'IN_TRANSIT'] as const)(
    'R6: a %s input → E_LOT_NOT_USABLE',
    async (status) => {
      const a = await newActor();
      const lot = await makeLot(a, 10_000n, { status, ...(status === 'DRAFT' && { code: null }) });
      expect(
        await codeOf(runCommand('operation.split', { lotId: lot.id, outputsKg: ['1'] }, ctxOf(a))),
      ).toBe('E_LOT_NOT_USABLE');
    },
  );

  it('R6: a recalled input → E_LOT_NOT_USABLE (merge)', async () => {
    const a = await newActor();
    const ok = await makeLot(a, 1_000n);
    const recalled = await makeLot(a, 1_000n, { recalledAt: new Date() });
    expect(
      await codeOf(runCommand('operation.merge', { lotIds: [ok.id, recalled.id] }, ctxOf(a))),
    ).toBe('E_LOT_NOT_USABLE');
    expect(await qtyOf(ok.id)).toBe(1_000n);
  });

  it("a stranger's lot is not found; a lot we originated but no longer hold is E_NOT_HOLDER", async () => {
    const a = await newActor();
    const b = await newActor();
    const theirs = await makeLot(b, 5_000n);
    expect(
      await codeOf(runCommand('operation.split', { lotId: theirs.id, outputsKg: ['1'] }, ctxOf(a))),
    ).toBe('E_NOT_FOUND');
    const shipped = await makeLot(a, 5_000n, { holderOrgId: b.orgId });
    expect(
      await codeOf(
        runCommand('operation.split', { lotId: shipped.id, outputsKg: ['1'] }, ctxOf(a)),
      ),
    ).toBe('E_NOT_HOLDER');
  });

  it('roles: a COLLECTOR may split but not merge or process', async () => {
    const a = await newActor();
    const [x, y] = [await makeLot(a, 2_000n), await makeLot(a, 2_000n)];
    const collector = ctxOf(a, ['COLLECTOR']);
    expect(
      await codeOf(runCommand('operation.split', { lotId: x.id, outputsKg: ['1'] }, collector)),
    ).toBe('OK');
    expect(await codeOf(runCommand('operation.merge', { lotIds: [x.id, y.id] }, collector))).toBe(
      'E_FORBIDDEN',
    );
    expect(
      await codeOf(
        runCommand(
          'operation.process',
          {
            inputs: [{ lotId: y.id, qtyKg: '1' }],
            steps: ['DRY'],
            outputForm: 'FRESH',
            outputKg: '1',
          },
          collector,
        ),
      ),
    ).toBe('E_FORBIDDEN');
  });
});

describe('preview (ConfirmCard)', () => {
  it('shows codes, kg and the balance line', async () => {
    const a = await newActor();
    const lot = await makeLot(a, 100_000n);
    const def = getCommand('operation.process');
    const input: unknown = def?.input.parse({
      inputs: [{ lotId: lot.id, qtyKg: '100' }],
      steps: ['DRY'],
      outputForm: 'DRIED_WHOLE',
      outputKg: '80',
      losses: [{ category: 'MOISTURE', qtyKg: '20' }],
    });
    const preview = await withTx(
      (tx) => def?.preview?.(ctxOf(a), input, tx) ?? Promise.reject(new Error('no preview')),
    );
    const text = JSON.stringify(preview);
    expect(text).toContain(lot.code ?? '');
    expect(text).toContain('100.000 kg');
    expect(text).toMatch(/Balance.*100\.000 kg = 80\.000 kg \+ 20\.000 kg loss ✓/);
  });
});

describe('mass conservation through the real commands (DB property)', () => {
  it(`random merge/split/process sequences keep Σ qty + Σ losses = Σ SOURCE (${String(DB_RUNS)} runs)`, async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.bigInt({ min: 1_000n, max: 200_000n }), { minLength: 2, maxLength: 4 }),
        fc.array(
          fc.record({
            kind: fc.constantFrom('merge', 'split', 'process'),
            a: fc.nat(10),
            b: fc.nat(10),
            pct: fc.integer({ min: 1, max: 120 }),
            skew: fc.constantFrom(0n, 0n, 0n, 1n, -1n),
          }),
          { minLength: 1, maxLength: 6 },
        ),
        async (seeds, steps) => {
          const a = await newActor();
          for (const g of seeds) await makeLot(a, g);
          for (const st of steps) {
            const live = await prisma.lot.findMany({
              where: { holderOrgId: a.orgId, status: 'ACTIVE' },
              orderBy: { id: 'asc' },
            });
            if (live.length === 0) break;
            const x = live[st.a % live.length];
            const y = live[st.b % live.length];
            if (!x || !y) break;
            const take = (x.qtyG * BigInt(st.pct)) / 100n || 1n; // pct > 100 → over-consume attempts
            const cmd =
              st.kind === 'merge'
                ? runCommand('operation.merge', { lotIds: [x.id, y.id] }, ctxOf(a))
                : st.kind === 'split'
                  ? runCommand(
                      'operation.split',
                      { lotId: x.id, outputsKg: [(Number(take) / 1000).toFixed(3)] },
                      ctxOf(a),
                    )
                  : runCommand(
                      'operation.process',
                      {
                        inputs: [{ lotId: x.id, qtyKg: (Number(take) / 1000).toFixed(3) }],
                        steps: ['DRY'],
                        outputForm: 'DRIED_WHOLE',
                        outputKg: (Number(take - take / 10n + st.skew) / 1000).toFixed(3),
                        losses:
                          take / 10n > 0n
                            ? [
                                {
                                  category: 'MOISTURE',
                                  qtyKg: (Number(take / 10n) / 1000).toFixed(3),
                                },
                              ]
                            : [],
                      },
                      ctxOf(a),
                    );
            const result = await codeOf(cmd);
            expect([
              'OK',
              'E_QTY_EXCEEDS_AVAILABLE',
              'E_MASS_BALANCE',
              'E_VALIDATION',
              'E_LOT_NOT_USABLE',
            ]).toContain(result);
          }
          const sums = await prisma.$queryRaw<{ lots: bigint; losses: bigint; source: bigint }[]>`
            SELECT
              (SELECT COALESCE(SUM(qty_g), 0) FROM lot WHERE holder_org_id = ${a.orgId}::uuid)::bigint AS lots,
              (SELECT COALESCE(SUM(l.qty_g), 0) FROM operation_loss l JOIN operation o ON o.id = l.operation_id WHERE o.org_id = ${a.orgId}::uuid)::bigint AS losses,
              (SELECT COALESCE(SUM(initial_qty_g), 0) FROM lot WHERE holder_org_id = ${a.orgId}::uuid AND origin_type = 'SOURCE')::bigint AS source`;
          const t = sums[0];
          if (!t) throw new Error('no totals');
          expect(t.lots + t.losses).toBe(t.source);
          expect(
            await prisma.lot.count({ where: { holderOrgId: a.orgId, qtyG: { lt: 0n } } }),
          ).toBe(0);
        },
      ),
      { numRuns: DB_RUNS },
    );
  }, 300_000);
});

describe('concurrency (R1 under contention) + lock-hold timing', () => {
  it('10 concurrent 1 kg splits of a 4.5 kg lot: exactly 4 succeed, the rest are R1 refusals', async () => {
    resetLockStats();
    const a = await newActor();
    const lot = await makeLot(a, 4_500n);
    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        codeOf(runCommand('operation.split', { lotId: lot.id, outputsKg: ['1'] }, ctxOf(a))),
      ),
    );
    expect(results.filter((r) => r === 'OK')).toHaveLength(4);
    expect(results.filter((r) => r === 'E_QTY_EXCEEDS_AVAILABLE')).toHaveLength(6);
    expect(await prisma.lot.findUniqueOrThrow({ where: { id: lot.id } })).toMatchObject({
      qtyG: 500n,
      status: 'ACTIVE',
    });
  });

  it('a lot emptied by concurrent splits becomes DEPLETED and further takes are R6 refusals', async () => {
    const a = await newActor();
    const lot = await makeLot(a, 3_000n);
    const results = await Promise.all(
      Array.from({ length: 6 }, () =>
        codeOf(runCommand('operation.split', { lotId: lot.id, outputsKg: ['1'] }, ctxOf(a))),
      ),
    );
    expect(results.filter((r) => r === 'OK')).toHaveLength(3);
    expect(results.filter((r) => r === 'E_LOT_NOT_USABLE')).toHaveLength(3);
    expect(await prisma.lot.findUniqueOrThrow({ where: { id: lot.id } })).toMatchObject({
      qtyG: 0n,
      status: 'DEPLETED',
    });
  });

  it('two merges sharing a lot: one wins, the other finds it depleted', async () => {
    const a = await newActor();
    const [x, y, z] = [
      await makeLot(a, 1_000n),
      await makeLot(a, 1_000n),
      await makeLot(a, 1_000n),
    ];
    const results = await Promise.all([
      codeOf(runCommand('operation.merge', { lotIds: [x.id, y.id] }, ctxOf(a))),
      codeOf(runCommand('operation.merge', { lotIds: [z.id, y.id] }, ctxOf(a))),
    ]);
    expect(results.sort()).toEqual(['E_LOT_NOT_USABLE', 'OK']);
  });

  it('20 mixed concurrent operations on overlapping lots: no deadlock, mass conserved; report lock-hold p95', async () => {
    const a = await newActor();
    const lots = await Promise.all(Array.from({ length: 6 }, () => makeLot(a, 50_000n)));
    const id = (i: number) => lots[i % lots.length]?.id ?? '';
    const ops = Array.from({ length: 20 }, (_, i) =>
      i % 3 === 0
        ? runCommand('operation.merge', { lotIds: [id(i), id(i + 1)] }, ctxOf(a))
        : i % 3 === 1
          ? runCommand('operation.split', { lotId: id(i), outputsKg: ['2'] }, ctxOf(a))
          : runCommand(
              'operation.process',
              {
                inputs: [
                  { lotId: id(i), qtyKg: '5' },
                  { lotId: id(i + 2), qtyKg: '5' },
                ],
                steps: ['DRY'],
                outputForm: 'DRIED_WHOLE',
                outputKg: '9',
                losses: [{ category: 'MOISTURE', qtyKg: '1' }],
              },
              ctxOf(a),
            ),
    );
    const results = await Promise.all(ops.map(codeOf));
    expect(
      results.every((r) => ['OK', 'E_LOT_NOT_USABLE', 'E_QTY_EXCEEDS_AVAILABLE'].includes(r)),
    ).toBe(true);
    const totals = await prisma.$queryRaw<{ lots: bigint; losses: bigint }[]>`
      SELECT (SELECT SUM(qty_g) FROM lot WHERE holder_org_id = ${a.orgId}::uuid)::bigint AS lots,
             (SELECT COALESCE(SUM(l.qty_g),0) FROM operation_loss l JOIN operation o ON o.id = l.operation_id WHERE o.org_id = ${a.orgId}::uuid)::bigint AS losses`;
    const t = totals[0];
    if (!t) throw new Error('no totals');
    expect(t.lots + t.losses).toBe(300_000n);

    const stats = lockStats();
    // Also written to a file: Vitest hides console output of passing tests.
    mkdirSync(fileURLToPath(new URL('../test-results', import.meta.url)), { recursive: true });
    writeFileSync(
      fileURLToPath(new URL('../test-results/lock-timing.json', import.meta.url)),
      JSON.stringify(
        {
          at: new Date().toISOString(),
          scenario: '20 mixed concurrent operations on 6 overlapping lots',
          ...stats,
        },
        null,
        2,
      ),
    );
    // Reported in the chapter report (owner request): how long lot row locks are held, lock → commit.
    console.info(
      `[lock-timing] operations under contention: n=${String(stats.count)} p50=${String(stats.p50)}ms p95=${String(stats.p95)}ms max=${String(stats.max)}ms`,
    );
    expect(stats.count).toBeGreaterThanOrEqual(20);
    expect(stats.p95).toBeLessThan(2000);
  }, 120_000);
});
