// Sandbox (P48; SDD §14, §23, screen 02): the story replayed through the real commands, reset,
// checkpoints and progress, switch user, and the narrow R3 exception for the reset.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import request from 'supertest';
import { v7 as uuidv7 } from 'uuid';
import { beforeAll, describe, expect, it } from 'vitest';

import '../src/modules/index.js';
import { createApp } from '../src/app.js';
import { runCommand, runQuery } from '../src/core/command/runner.js';
import { isSandboxResetting, waitForSandbox } from '../src/core/sandboxState.js';
import { prisma } from '../src/db/prisma.js';
import { ORGS, ROLE_CARDS, SANDBOX_ORG_IDS, USERS } from '../src/modules/sandbox/ids.js';
import { rebuildSandbox } from '../src/modules/sandbox/service.js';
import { resetLiveLotCache } from '../src/routes/public.js';

import { ORIGIN } from './helpers/http.js';
import { codeOf, ctxOf, lot, material, newOrg } from './helpers/world.js';

import type { Ctx } from '../src/core/command/types.js';

const LIMIT_MS = process.env.CI ? 15_000 : 5_000;
const timings: number[] = [];

const meera = (via: Ctx['via'] = 'UI'): Ctx => ({
  requestId: uuidv7(),
  user: { id: USERS.meera.id, name: USERS.meera.name, locale: 'en' },
  orgId: ORGS.mx.id,
  roles: ['QA_MANAGER', 'ORG_ADMIN'],
  isSandbox: true,
  via,
});
const farah = (): Ctx => ({
  ...meera(),
  user: { id: USERS.farah.id, name: USERS.farah.name, locale: 'en' },
  orgId: ORGS.my.id,
  roles: ['QA_MANAGER'],
});

const byCode = (code: string) => prisma.lot.findUniqueOrThrow({ where: { code } });
const kgOf = (g: bigint) => Number(g) / 1000;

beforeAll(async () => {
  timings.push(await rebuildSandbox('FULL'));
}, 120_000);

describe('the story, replayed through the real commands', () => {
  it('leaves the exact quantities of SDD §23', async () => {
    for (const [code, initial] of [
      ['COL-A-01', 120],
      ['COL-B-01', 100],
      ['COL-C-01', 80],
    ] as const) {
      const l = await byCode(code);
      expect([kgOf(l.initialQtyG), kgOf(l.qtyG), l.status, l.originType]).toEqual([
        initial,
        0,
        'DEPLETED',
        'SOURCE',
      ]);
    }
    expect(await byCode('AGG-01')).toMatchObject({
      initialQtyG: 300_000n,
      qtyG: 0n,
      status: 'DEPLETED',
      holderOrgId: ORGS.agg.id,
    });
    const pwd = await byCode('PWD-01');
    expect(pwd).toMatchObject({ initialQtyG: 285_000n, qtyG: 0n, form: 'POWDER' });
    const proc = await prisma.operation.findFirstOrThrow({
      where: { type: 'PROCESS', outputs: { some: { lotId: pwd.id } } },
      include: { losses: true },
    });
    expect(proc.losses.map((l) => [l.category, kgOf(l.qtyG)]).sort()).toEqual([
      ['FOREIGN_MATTER', 12],
      ['MOISTURE', 3],
    ]);
    // X: 185 dispatched, 180 received + 5 damaged, 0.5 sampled, 179.5 decided as 150 reject + 29.5 quarantine.
    const a = await byCode('PWD-01A');
    expect(a).toMatchObject({
      initialQtyG: 185_000n,
      qtyG: 0n,
      status: 'DEPLETED',
      holderOrgId: ORGS.mx.id,
    });
    const t = await prisma.transfer.findFirstOrThrow({ where: { lotId: a.id } });
    expect(t).toMatchObject({
      dispatchedG: 185_000n,
      receivedG: 180_000n,
      damagedG: 5_000n,
      shortageG: 0n,
      status: 'RECEIVED_WITH_DISCREPANCY',
    });
    expect(await byCode('PWD-01A-R')).toMatchObject({ qtyG: 150_000n, status: 'REJECTED' });
    expect(await byCode('PWD-01A-Q')).toMatchObject({ qtyG: 29_500n, status: 'QUARANTINED' });
    expect(await byCode('PWD-01B')).toMatchObject({
      qtyG: 100_000n,
      status: 'ACTIVE',
      holderOrgId: ORGS.my.id,
    });
    const sample = await prisma.sample.findFirstOrThrow({ where: { lotId: a.id } });
    expect(sample.qtyG).toBe(500n);
  });

  it('TO-2026-000041: entered by Ravi, signed by Dr Iyer, lead 14.2 ppm → FAIL', async () => {
    const order = await prisma.testOrder.findUniqueOrThrow({ where: { code: 'TO-2026-000041' } });
    expect(order.status).toBe('SIGNED');
    const rs = await prisma.resultSet.findFirstOrThrow({
      where: { testOrderId: order.id },
      include: { results: { include: { parameter: true } } },
    });
    expect(rs).toMatchObject({
      status: 'SIGNED',
      submittedBy: USERS.ravi.id,
      signedBy: USERS.iyer.id,
    });
    const pb = rs.results.find((r) => r.parameter.code === 'PB');
    expect(pb?.valueNum?.toString()).toBe('14.2');
    expect(rs.results.find((r) => r.parameter.code === 'TAMC')).toBeUndefined(); // TAMC missing
    const review = await prisma.qaReview.findFirstOrThrow({
      where: { orgId: ORGS.mx.id, lot: { code: 'PWD-01A' } },
    });
    expect(review.evaluationSnapshot).toMatchObject({ overall: 'FAIL' });
  });

  it('the investigation flags exactly 6 lots, and Y is notified', async () => {
    const flags = await prisma.investigationFlag.findMany({
      where: { raisedByOrgId: ORGS.mx.id, status: 'OPEN' },
      include: { lot: { select: { code: true } } },
    });
    expect(flags.map((f) => f.lot.code).sort()).toEqual([
      'AGG-01',
      'COL-A-01',
      'COL-B-01',
      'COL-C-01',
      'PWD-01',
      'PWD-01B',
    ]);
    expect(
      await prisma.notification.count({
        where: { orgId: ORGS.my.id, type: 'INVESTIGATION_RAISED' },
      }),
    ).toBe(1);
  });

  it('the raiser’s own lots are not flagged, but recall impact and My Work show them as affected own stock', async () => {
    type Impact = {
      rows: { code: string | null; own: boolean; status: string | null; alert: string }[];
      counts: { lots: number; orgs: number };
    };
    const impact = (await runQuery('lineage.recallImpact', { code: 'PWD-01A' }, meera()))
      .data as Impact;
    const own = impact.rows.filter((r) => r.own).map((r) => [r.code, r.status, r.alert]);
    expect(own).toEqual(
      expect.arrayContaining([
        ['PWD-01A', 'DEPLETED', 'NONE'],
        ['PWD-01A-Q', 'QUARANTINED', 'NONE'],
        ['PWD-01A-R', 'REJECTED', 'NONE'],
      ]),
    );
    expect(impact.rows.find((r) => r.code === 'PWD-01B')).toMatchObject({
      own: false,
      alert: 'UNDER_INVESTIGATION',
    });
    type Work = {
      sections: {
        key: string;
        count: number;
        items: { code: string | null; subtitle: string | null }[];
      }[];
    };
    const work = (await runQuery('mywork.queue', {}, meera())).data as Work;
    const affected = work.sections.find((x) => x.key === 'affected_own_stock');
    // Still-held stock only (PWD-01A itself is depleted), each tagged with the investigation's root.
    expect(affected?.items.map((i) => i.code).sort()).toEqual(['PWD-01A-Q', 'PWD-01A-R']);
    expect(affected?.items[0]?.subtitle).toMatch(/kg · PWD-01A$/);
    // Farah (Y) is not the raiser: her lot is flagged instead, so she has no "own stock" entries.
    const y = (await runQuery('mywork.queue', {}, farah())).data as Work;
    expect(y.sections.find((x) => x.key === 'affected_own_stock')?.count).toBe(0);
    expect(y.sections.find((x) => x.key === 'open_investigations')?.count).toBe(1);
  });

  it('acceptance: /api/public/live-lot shows PWD-01B under investigation', async () => {
    resetLiveLotCache();
    const res = await request(createApp()).get('/api/public/live-lot');
    expect((res.body as { data: { lot: unknown } }).data.lot).toMatchObject({
      code: 'PWD-01B',
      statusLabel: 'UNDER_INVESTIGATION',
    });
  });

  it('a healthy Shatavari chain with a published passport, ~60 historical lots, the demo specs', async () => {
    const passport = await prisma.passport.findFirstOrThrow({ where: { orgId: ORGS.my.id } });
    const res = await request(createApp()).get(`/api/public/passport/${passport.slug}`);
    expect(res.status).toBe(200);
    const p = (
      res.body as {
        data: { sandbox: boolean; tests: { result: string }[]; lot: { alert: string } };
      }
    ).data;
    expect(p.sandbox).toBe(true);
    expect(p.lot.alert).toBe('NONE');
    expect(
      p.tests.filter((t) => t.result !== 'NOT_TESTED').every((t) => t.result === 'CONFORMING'),
    ).toBe(true);
    const sources = await prisma.lot.count({
      where: { originOrgId: { in: [ORGS.colA.id, ORGS.colB.id, ORGS.colC.id] } },
    });
    expect(sources).toBe(3 + 2 + 60); // story + Shatavari + history
    const specs = await prisma.specVersion.findMany({
      where: { spec: { orgId: { in: [ORGS.mx.id, ORGS.my.id] } } },
      include: { parameters: true },
    });
    expect(
      specs.every(
        (v) =>
          v.isDemo &&
          v.status === 'APPROVED' &&
          v.sourceRef === 'DEMO VALUES — not official pharmacopoeial limits',
      ),
    ).toBe(true);
    const pb = specs[0]?.parameters.find((x) => x.code === 'PB');
    expect(pb?.max?.toString()).toBe('10');
  });
});

describe('reset', () => {
  it('is idempotent: same story after tampering; visitors’ data and changed memberships are restored', async () => {
    const before = await prisma.lot.findMany({
      where: { code: { in: ['PWD-01A-Q', 'PWD-01B', 'AGG-01'] } },
      select: { code: true, qtyG: true, status: true },
      orderBy: { code: 'asc' },
    });
    await prisma.membership.deleteMany({ where: { userId: USERS.farah.id } });
    await lot({ orgId: ORGS.colA.id, userId: USERS.asha.id, name: 'A' }, await material(), 1_000n);
    const auditBefore = await prisma.auditEvent.count();
    timings.push(await rebuildSandbox('FULL'));
    const after = await prisma.lot.findMany({
      where: { code: { in: ['PWD-01A-Q', 'PWD-01B', 'AGG-01'] } },
      select: { code: true, qtyG: true, status: true },
      orderBy: { code: 'asc' },
    });
    expect(after).toEqual(before);
    expect(
      await prisma.membership.count({ where: { userId: USERS.farah.id, orgId: ORGS.my.id } }),
    ).toBe(1);
    expect(
      await prisma.lot.count({
        where: { originOrgId: { in: [ORGS.colA.id, ORGS.colB.id, ORGS.colC.id] } },
      }),
    ).toBe(65);
    expect(await prisma.auditEvent.count()).toBeGreaterThan(auditBefore); // the log is append-only
  }, 120_000);

  it('sandbox.reset answers at once (RESETTING); visitors wait; a second reset joins; then rate-limited', async () => {
    expect(
      await codeOf(runCommand('sandbox.reset', { to: 'FULL' }, ctxOf(await newOrg('Real')))),
    ).toBe('E_FORBIDDEN');
    const t0 = performance.now();
    const res = await runCommand('sandbox.reset', { to: 'S0' }, meera());
    expect(performance.now() - t0).toBeLessThan(1500); // the rebuild runs in the background
    expect(res.data).toMatchObject({ to: 'S0', state: 'RESETTING', joined: false });
    expect(isSandboxResetting()).toBe(true);

    // While rebuilding: visitors' commands/queries and "Enter as" wait; the public endpoints say so.
    expect(await codeOf(runQuery('mywork.queue', {}, meera()))).toBe('E_SANDBOX_RESETTING');
    const sw = await request(createApp())
      .post('/api/cmd/sandbox.switchUser')
      .set('Origin', ORIGIN)
      .send({ roleKey: 'qa_x' });
    expect(sw.status).toBe(503);
    expect((sw.body as { error: { code: string } }).error.code).toBe('E_SANDBOX_RESETTING');
    resetLiveLotCache();
    const live = await request(createApp()).get('/api/public/live-lot');
    expect((live.body as { data: unknown }).data).toEqual({ state: 'RESETTING', lot: null });
    const status = await request(createApp()).get('/api/public/sandbox/status');
    expect((status.body as { data: { state: string } }).data.state).toBe('RESETTING');
    // A concurrent reset collapses into the running one.
    expect((await runCommand('sandbox.reset', { to: 'FULL' }, meera())).data).toMatchObject({
      joined: true,
      state: 'RESETTING',
    });

    await waitForSandbox();
    const done = (await request(createApp()).get('/api/public/sandbox/status')).body as {
      data: { state: string; lastMs: number; lastTo: string };
    };
    expect(done.data).toMatchObject({ state: 'READY', lastTo: 'S0' });
    timings.push(done.data.lastMs);
    expect(await prisma.lot.count({ where: { code: 'COL-A-01' } })).toBe(0); // before stop 1
    expect(await prisma.lot.count({ where: { originOrgId: ORGS.colC.id } })).toBeGreaterThan(0); // base world present
    try {
      await runCommand('sandbox.reset', { to: 'FULL' }, meera());
      expect.unreachable();
    } catch (e) {
      expect((e as { code: string }).code).toBe('E_RATE_LIMITED');
      expect((e as { details: { retryAfterS: number } }).details.retryAfterS).toBeGreaterThan(100);
    }
  }, 120_000);

  it('story progress from S0: skips are per visitor; doing a stop counts for everyone', async () => {
    const mine = uuidv7();
    const other = uuidv7();
    type P = {
      steps: { step: number; done: boolean; how: string | null }[];
      current: number | null;
    };
    const progress = async (storyId: string) =>
      (await runQuery('sandbox.storyProgress', { storyId }, meera())).data as P;
    expect((await progress(mine)).current).toBe(1);
    await runCommand('sandbox.storyAdvance', { storyId: mine, step: 1 }, meera());
    expect((await progress(mine)).steps[0]).toEqual({ step: 1, done: true, how: 'SKIPPED' });
    expect((await progress(mine)).current).toBe(2);
    expect((await progress(other)).current).toBe(1);
    expect(
      await codeOf(
        runCommand('sandbox.storyAdvance', { storyId: mine, step: 3, kind: 'DONE' }, meera()),
      ),
    ).toBe('E_VALIDATION');
    expect(
      await codeOf(
        runQuery('sandbox.storyProgress', { storyId: mine }, ctxOf(await newOrg('Real'))),
      ),
    ).toBe('E_FORBIDDEN');
  });

  it('after the full story, stops 1–8 are done for everyone; stop 9 when the visitor sees the trace', async () => {
    timings.push(await rebuildSandbox('FULL'));
    const storyId = uuidv7();
    type P = { steps: { done: boolean; how: string | null }[]; current: number | null };
    const p = (await runQuery('sandbox.storyProgress', { storyId }, farah())).data as P;
    expect(p.steps.slice(0, 8).every((s) => s.done && s.how === 'DONE')).toBe(true);
    expect(p.current).toBe(9);
    await runCommand('sandbox.storyAdvance', { storyId, step: 9, kind: 'DONE' }, farah());
    expect(
      ((await runQuery('sandbox.storyProgress', { storyId }, farah())).data as P).current,
    ).toBeNull();
  }, 120_000);

  it(`rebuild time < ${String(LIMIT_MS)} ms (logged)`, () => {
    mkdirSync(fileURLToPath(new URL('../test-results', import.meta.url)), { recursive: true });
    writeFileSync(
      fileURLToPath(new URL('../test-results/sandbox-reset.json', import.meta.url)),
      JSON.stringify({ at: new Date().toISOString(), ms: timings }, null, 2),
    );
    expect(Math.max(...timings)).toBeLessThan(LIMIT_MS);
  });
});

describe('dates (chapter 09c): 3–4 weeks of history, in order, ending yesterday', () => {
  const DAY = 86_400_000;
  const istToday = () => {
    const d = Math.floor((Date.now() + 330 * 60_000) / DAY);
    return new Date(d * DAY - 330 * 60_000);
  };

  it('spreads the sandbox lots over the last four weeks, none today or later', async () => {
    const lots = await prisma.lot.findMany({
      where: { originOrgId: { in: [...SANDBOX_ORG_IDS] } },
      select: { createdAt: true, updatedAt: true, submittedAt: true },
    });
    expect(lots.length).toBeGreaterThan(50);
    const created = lots.map((l) => l.createdAt.getTime());
    expect(Math.min(...created)).toBeGreaterThanOrEqual(istToday().getTime() - 29 * DAY);
    expect(Math.max(...created)).toBeLessThan(istToday().getTime());
    // Spread, not bunched: at least 15 distinct days.
    expect(new Set(created.map((t) => Math.floor(t / DAY))).size).toBeGreaterThanOrEqual(15);
    for (const l of lots) {
      expect(l.updatedAt.getTime()).toBeGreaterThanOrEqual(l.createdAt.getTime());
      expect(l.updatedAt.getTime()).toBeLessThan(istToday().getTime());
      if (l.submittedAt)
        expect(l.submittedAt.getTime()).toBeGreaterThanOrEqual(l.createdAt.getTime());
    }
  });

  it('tells the story in order', async () => {
    const t = async (code: string) => (await byCode(code)).createdAt.getTime();
    const order = [
      await t('COL-A-01'),
      await t('AGG-01'),
      await t('PWD-01'),
      await t('PWD-01A'),
      await t('PWD-01A-R'),
    ];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    const rs = await prisma.resultSet.findFirstOrThrow({
      where: { testOrder: { code: 'TO-2026-000041' }, version: 1 },
    });
    const pwdA = await byCode('PWD-01A');
    expect(rs.signedAt?.getTime()).toBeGreaterThan(pwdA.createdAt.getTime());
    expect(rs.signedAt?.getTime()).toBeLessThan(await t('PWD-01A-R'));
  });

  it('every signed order took 1–4 days at the lab, and the summary agrees', async () => {
    const signed = await prisma.resultSet.findMany({
      where: { version: 1, signedAt: { not: null }, testOrder: { labOrgId: ORGS.shree.id } },
      select: { signedAt: true, submittedAt: true, testOrderId: true },
    });
    expect(signed.length).toBeGreaterThanOrEqual(4);
    const idTime = (id: string) => parseInt(id.replace(/-/g, '').slice(0, 12), 16);
    for (const r of signed) {
      const days = ((r.signedAt?.getTime() ?? 0) - idTime(r.testOrderId)) / DAY;
      expect(days).toBeGreaterThanOrEqual(1);
      expect(days).toBeLessThanOrEqual(4);
      expect(r.signedAt?.getTime()).toBeGreaterThan(r.submittedAt?.getTime() ?? 0);
    }
    const ctx = {
      ...meera('SYSTEM'),
      user: { id: USERS.iyer.id, name: USERS.iyer.name, locale: 'en' as const },
      orgId: ORGS.shree.id,
      roles: ['LAB_SIGNATORY' as const],
    };
    const sum = (await runQuery('testOrder.summary', { side: 'LAB' }, ctx)).data as {
      medianTurnaroundH: number;
    };
    expect(sum.medianTurnaroundH).toBeGreaterThanOrEqual(24);
    expect(sum.medianTurnaroundH).toBeLessThanOrEqual(96);
  });

  it('audit rows carry the same times as the records they describe', async () => {
    const rows = await prisma.$queryRaw<{ n: bigint }[]>`
      SELECT count(*) AS n FROM audit_event a JOIN lot l ON l.id = a.entity_id::uuid
      WHERE a.command = 'lot.submit' AND a.entity_type = 'LOT'
        AND l.origin_org_id = ANY(${[...SANDBOX_ORG_IDS]}::uuid[])
        AND abs(extract(epoch FROM a.created_at - l.submitted_at)) > 1`;
    expect(Number(rows[0]?.n)).toBe(0);
  });
});

describe('guards', () => {
  it('codeOverride is honoured only for the seed (SYSTEM, sandbox)', async () => {
    const real = await newOrg('Real');
    const m = await material();
    const l = await lot(real, m, 2_000n);
    expect(
      await codeOf(
        runCommand('operation.split', { lotId: l.id, outputsKg: ['1'] }, ctxOf(real), {
          codeOverride: { LOT: ['FAKE-01'] },
        }),
      ),
    ).toBe('E_FORBIDDEN');
    expect(
      await codeOf(
        runCommand(
          'operation.split',
          { lotId: l.id, outputsKg: ['1'] },
          { ...ctxOf(real), via: 'SYSTEM' },
          { codeOverride: { LOT: ['FAKE-01'] } },
        ),
      ),
    ).toBe('E_FORBIDDEN');
    expect(await codeOf(runCommand('sandbox.storyCheckpoint', { checkpoint: 'S3' }, meera()))).toBe(
      'E_FORBIDDEN',
    ); // not SYSTEM
  });

  it('the sandbox can’t add materials to the shared catalog (open item 5)', async () => {
    expect(
      await codeOf(
        runCommand(
          'material.create',
          { botanicalName: 'Sandboxia testii', plantPart: 'ROOT' },
          meera(),
        ),
      ),
    ).toBe('E_FORBIDDEN');
  });

  it('R3 still holds: a signed result set can’t be deleted outside a sandbox reset, nor a real one inside', async () => {
    const sandboxSet = await prisma.resultSet.findFirstOrThrow({
      where: { status: 'SIGNED', testOrder: { code: 'TO-2026-000041' } },
    });
    await expect(prisma.resultSet.delete({ where: { id: sandboxSet.id } })).rejects.toThrow(
      /cannot be deleted/,
    );
    // A real org's signed set, even with the reset flag on.
    const realSigned = await prisma.resultSet.findFirst({
      where: { status: 'SIGNED', testOrder: { requestingOrg: { isSandbox: false } } },
    });
    if (realSigned) {
      await expect(
        prisma.$transaction(async (tx) => {
          await tx.$executeRawUnsafe(`SET LOCAL herbproof.sandbox_reset = 'on'`);
          await tx.resultSet.delete({ where: { id: realSigned.id } });
        }),
      ).rejects.toThrow(/cannot be deleted/);
    }
  });
});

describe('switch user and role cards', () => {
  it('GET /api/public/sandbox/roles lists the 7 characters', async () => {
    const res = await request(createApp()).get('/api/public/sandbox/roles');
    const roles = (res.body as { data: { key: string; orgName: string; character: string }[] })
      .data;
    expect(roles.map((r) => r.key)).toEqual(ROLE_CARDS.map((c) => c.key));
    expect(roles.find((r) => r.key === 'qa_y')).toMatchObject({
      orgName: 'Manufacturer Y',
      character: 'Farah S.',
    });
  });

  it('opens a normal session for a seeded character; refuses anyone in a real org; 20 per hour per IP', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/cmd/sandbox.switchUser')
      .set('Origin', ORIGIN)
      .send({ roleKey: 'qa_x' });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const cookie = res.headers['set-cookie'] as unknown as string[];
    expect(cookie.join(';')).toMatch(/session_token=/);
    const me = await request(app).get('/api/q/me').set('Cookie', cookie);
    expect(me.status).toBe(200);
    expect(JSON.stringify(me.body)).toContain(USERS.meera.id);

    expect(
      (
        await request(app)
          .post('/api/cmd/sandbox.switchUser')
          .set('Origin', ORIGIN)
          .send({ roleKey: 'nobody' })
      ).status,
    ).toBe(400);
    // A character who also belongs to a real organisation is never entered this way.
    const real = await newOrg('Real');
    await prisma.membership.create({
      data: { id: uuidv7(), orgId: real.orgId, userId: USERS.joseph.id, roles: ['ORG_ADMIN'] },
    });
    const refused = await request(app)
      .post('/api/cmd/sandbox.switchUser')
      .set('Origin', ORIGIN)
      .send({ roleKey: 'admin' });
    expect(refused.status).toBe(403);
    await prisma.membership.deleteMany({ where: { orgId: real.orgId, userId: USERS.joseph.id } });

    const limited = createApp();
    let last = 0;
    for (let i = 0; i < 21; i++)
      last = (
        await request(limited)
          .post('/api/cmd/sandbox.switchUser')
          .set('Origin', ORIGIN)
          .send({ roleKey: 'collector' })
      ).status;
    expect(last).toBe(429);
  });

  it('every sandbox org is sandbox-flagged', async () => {
    expect(
      await prisma.organization.count({ where: { id: { in: SANDBOX_ORG_IDS }, isSandbox: true } }),
    ).toBe(7);
  });
});
