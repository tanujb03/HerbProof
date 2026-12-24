// Lineage trace, recall impact, investigations, recall (P46; SDD §12.5, §13.5, R15, R11, R12).
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import '../src/modules/index.js';
import { afterCommit, settle } from '../src/core/command/afterCommit.js';
import { runCommand, runQuery } from '../src/core/command/runner.js';
import { prisma } from '../src/db/prisma.js';
import { clearImpactCache } from '../src/modules/lineage/cache.js';

import {
  codeOf,
  colleague,
  ctxOf,
  lot,
  material,
  newOrg,
  partner,
  type Actor,
} from './helpers/world.js';

import type { InvestigationRaiseDTO, LineageTraceDTO, RecallImpactDTO } from '@herbproof/shared';

let mat: string;
beforeAll(async () => {
  mat = await material();
});
beforeEach(() => {
  clearImpactCache();
});

type Ops = { outputs: { lotId: string; code: string }[] };

/**
 * P: S1 (100 kg) + S2 (50 kg) → merge M (150) → split X (60) → process Z (powder, 54 + 6 moisture)
 * → dispatched to Q and received. Q holds Z; everything else stays with P.
 */
async function chain() {
  const p = await newOrg('Processor');
  const q = await newOrg('Brand');
  await partner(p, q);
  const s1 = await lot(p, mat, 100_000n, { collectorNames: ['Private Person'] });
  const s2 = await lot(p, mat, 50_000n);
  const m = (
    (await runCommand('operation.merge', { lotIds: [s1.id, s2.id] }, ctxOf(p))).data as Ops
  ).outputs[0];
  const x = (
    (await runCommand('operation.split', { lotId: m?.lotId, outputsKg: ['60'] }, ctxOf(p)))
      .data as Ops
  ).outputs[0];
  const z = (
    (
      await runCommand(
        'operation.process',
        {
          inputs: [{ lotId: x?.lotId, qtyKg: '60' }],
          steps: ['DRY', 'GRIND'],
          outputForm: 'POWDER',
          outputKg: '54',
          losses: [{ category: 'MOISTURE', qtyKg: '6' }],
        },
        ctxOf(p),
      )
    ).data as Ops
  ).outputs[0];
  const t = (await runCommand('transfer.dispatch', { lotId: z?.lotId, toOrgId: q.orgId }, ctxOf(p)))
    .data as { id: string };
  await runCommand('transfer.receive', { transferId: t.id, receivedKg: '54' }, ctxOf(q));
  if (!m || !x || !z) throw new Error('chain failed');
  return { p, q, s1, s2, m, x, z };
}

const trace = async (a: Actor, code: string, direction = 'BOTH', depth = 5) =>
  (await runQuery('lineage.trace', { code, direction, depth }, ctxOf(a))).data as LineageTraceDTO;
const impact = async (a: Actor, code: string) =>
  (await runQuery('lineage.recallImpact', { code }, ctxOf(a))).data as RecallImpactDTO;
const state = async (ids: string[]) =>
  JSON.stringify(
    await prisma.lot.findMany({
      where: { id: { in: ids } },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        status: true,
        qtyG: true,
        holderOrgId: true,
        recalledAt: true,
        rowVersion: true,
      },
    }),
    (_k, v: unknown) => (typeof v === 'bigint' ? v.toString() : v),
  );

describe('lineage.trace', () => {
  it('upstream nodes with exact contribution shares and levels', async () => {
    const c = await chain();
    const t = await trace(c.p, c.z.code, 'UP');
    const by = Object.fromEntries(t.nodes.map((n) => [n.lotId, n]));
    expect(by[c.z.lotId]).toMatchObject({ level: 0, contributionShare: '100.0' });
    expect(by[c.x.lotId]).toMatchObject({ level: -1, contributionShare: '100.0' });
    expect(by[c.m.lotId]).toMatchObject({ level: -2, contributionShare: '100.0' });
    expect(by[c.s1.id]).toMatchObject({ level: -3, contributionShare: '66.7' });
    expect(by[c.s2.id]).toMatchObject({ level: -3, contributionShare: '33.3' });
    expect(t.edges).toHaveLength(4);
    expect(t.truncated).toBe(false);
  });

  it('downstream shares: the part of each descendant that came from the focus', async () => {
    const c = await chain();
    const t = await trace(c.p, c.s1.code ?? '', 'DOWN');
    const by = Object.fromEntries(t.nodes.map((n) => [n.lotId, n.contributionShare]));
    expect([by[c.m.lotId], by[c.x.lotId], by[c.z.lotId]]).toEqual(['66.7', '66.7', '66.7']);
  });

  it("nodes carry the material's first common name (screen 21: node line 2), else null", async () => {
    const c = await chain();
    expect((await trace(c.p, c.z.code, 'UP')).nodes.every((n) => n.commonName === null)).toBe(true);
    await prisma.material.update({
      where: { id: mat },
      data: { commonNames: ['Ashwagandha', 'Winter cherry'] },
    });
    const t = await trace(c.p, c.z.code, 'UP');
    expect(new Set(t.nodes.map((n) => n.commonName))).toEqual(new Set(['Ashwagandha']));
    await prisma.material.update({ where: { id: mat }, data: { commonNames: [] } });
  });

  it('depth limits the display (truncated) but not the shares', async () => {
    const c = await chain();
    const t = await trace(c.p, c.z.code, 'UP', 1);
    expect(t.nodes.map((n) => n.lotId).sort()).toEqual([c.x.lotId, c.z.lotId].sort());
    expect(t.truncated).toBe(true);
  });

  it('another org sees identity and alert only for lots it does not hold; strangers see nothing (R12)', async () => {
    const c = await chain();
    const t = await trace(c.q, c.z.code, 'UP');
    const z = t.nodes.find((n) => n.lotId === c.z.lotId);
    const s1 = t.nodes.find((n) => n.lotId === c.s1.id);
    expect(z).toMatchObject({ own: true, qtyKg: '54.000', status: 'ACTIVE' });
    expect(s1).toMatchObject({ own: false, qtyKg: null, status: null, contributionShare: '66.7' });
    expect(t.edges.find((e) => e.childLotId === c.m.lotId)?.qtyKg).toBeNull();
    expect(JSON.stringify(t)).not.toContain('Private Person');
    expect(
      await codeOf(runQuery('lineage.trace', { code: c.z.code }, ctxOf(await newOrg('Stranger')))),
    ).toBe('E_NOT_FOUND');
  });
});

describe('lineage.trace scope IMPACT + contribution (screen 21)', () => {
  it('brings in sister lots with their edges; contribution = share from the root’s source lots', async () => {
    const c = await chain();
    // Y: another split of M (a sister of X); W: Y (20 kg) merged with an unrelated lot U (30 kg).
    const y = (
      (await runCommand('operation.split', { lotId: c.m.lotId, outputsKg: ['20'] }, ctxOf(c.p)))
        .data as Ops
    ).outputs[0];
    const u = await lot(c.p, mat, 30_000n);
    const w = (
      (await runCommand('operation.merge', { lotIds: [y?.lotId, u.id] }, ctxOf(c.p))).data as Ops
    ).outputs[0];
    if (!y || !w) throw new Error('setup');

    const plain = await trace(c.p, c.z.code);
    expect(plain.nodes.some((n) => n.lotId === y.lotId)).toBe(false);
    expect(plain.nodes.every((n) => n.relation !== 'SISTER')).toBe(true);

    const t = (
      await runQuery(
        'lineage.trace',
        { code: c.z.code, direction: 'BOTH', depth: 5, scope: 'IMPACT' },
        ctxOf(c.p),
      )
    ).data as LineageTraceDTO;
    const by = Object.fromEntries(t.nodes.map((n) => [n.lotId, n]));
    expect(by[c.z.lotId]).toMatchObject({ relation: 'FOCUS', level: 0 });
    expect(by[c.m.lotId]).toMatchObject({ relation: 'UP', level: -2 });
    expect(by[y.lotId]).toMatchObject({
      relation: 'SISTER',
      level: -1,
      contributionShare: '100.0',
    });
    expect(by[w.lotId]).toMatchObject({ relation: 'SISTER', level: 0, contributionShare: '40.0' });
    expect(by[u.id]).toBeUndefined(); // not part of the impact set
    expect(t.edges.map((e) => `${e.parentLotId}->${e.childLotId}`)).toContain(
      `${c.m.lotId}->${y.lotId}`,
    );
    expect(new Set(t.edges.map((e) => `${e.parentLotId}->${e.childLotId}`)).size).toBe(
      t.edges.length,
    );

    const r = await impact(c.p, c.z.code);
    const share = Object.fromEntries(r.rows.map((x) => [x.lotId, x.contributionShare]));
    expect(share[c.z.lotId]).toBe('100.0');
    expect(share[y.lotId]).toBe('100.0');
    expect(share[w.lotId]).toBe('40.0');
    expect(share[c.s1.id]).toBe('100.0');
  });

  it('another org sees sisters as identity and alert only (R12)', async () => {
    const c = await chain();
    await runCommand('operation.split', { lotId: c.m.lotId, outputsKg: ['20'] }, ctxOf(c.p));
    const t = (await runQuery('lineage.trace', { code: c.z.code, scope: 'IMPACT' }, ctxOf(c.q)))
      .data as LineageTraceDTO;
    const sister = t.nodes.find((n) => n.relation === 'SISTER');
    expect(sister).toMatchObject({ own: false, qtyKg: null, status: null });
  });
});

describe('lineage.recallImpact', () => {
  it('root ∪ ancestors ∪ their descendants, with counts; foreign rows redacted', async () => {
    const c = await chain();
    const r = await impact(c.q, c.z.code);
    expect(r.rows.map((x) => x.lotId).sort()).toEqual(
      [c.s1.id, c.s2.id, c.m.lotId, c.x.lotId, c.z.lotId].sort(),
    );
    expect(r.counts).toEqual({ lots: 5, orgs: 2 });
    expect(r.rows.find((x) => x.lotId === c.m.lotId)).toMatchObject({
      own: false,
      qtyKg: null,
      holderName: c.p.name,
    });
  });

  it('is cached for 60 s and refreshed after a command touching its lots commits', async () => {
    const c = await chain();
    expect((await impact(c.p, c.z.code)).counts.lots).toBe(5);
    // A lot linked behind the cache's back is not seen yet (cached)...
    const sneaky = await lot(c.p, mat, 1_000n);
    const op = await prisma.operation.findFirstOrThrow({ where: { orgId: c.p.orgId } });
    await prisma.lineageEdge.create({
      data: { parentLotId: c.m.lotId, childLotId: sneaky.id, operationId: op.id, qtyG: 1n },
    });
    expect((await impact(c.p, c.z.code)).counts.lots).toBe(5);
    // ...until a real command touches one of the lots: then both new lots appear.
    await runCommand('operation.split', { lotId: c.m.lotId, outputsKg: ['10'] }, ctxOf(c.p));
    expect((await impact(c.p, c.z.code)).counts.lots).toBe(7);
  });

  it('a rolled-back command never runs its after-commit work', () => {
    const ran: string[] = [];
    const tx1 = {};
    const tx2 = {};
    afterCommit(tx1, () => ran.push('committed'));
    afterCommit(tx2, () => ran.push('rolled back'));
    settle(tx1, true);
    settle(tx2, false);
    settle(tx2, true); // already dropped
    expect(ran).toEqual(['committed']);
  });
});

describe('investigations (R15)', () => {
  it('raise flags every impacted lot, notifies holders and origins, and changes no status or quantity', async () => {
    const c = await chain();
    const qa = await colleague(c.q, ['QA_MANAGER']);
    const ids = [c.s1.id, c.s2.id, c.m.lotId, c.x.lotId, c.z.lotId];
    const before = await state(ids);
    const out = (
      await runCommand(
        'investigation.raise',
        { rootLotId: c.z.lotId, reason: 'Lead complaint from a customer' },
        ctxOf(qa, ['QA_MANAGER']),
      )
    ).data as InvestigationRaiseDTO;
    // Q's own lot Z is not flagged: flags are advisory to other holders.
    expect(out.flaggedLotIds.sort()).toEqual(ids.filter((id) => id !== c.z.lotId).sort());
    expect(out.skipped.own).toBe(1);
    expect(out.orgsNotified).toBe(1); // P, the holder and origin of every flagged lot
    expect(await state(ids)).toBe(before); // R15
    expect(
      await prisma.notification.count({
        where: { orgId: c.p.orgId, type: 'INVESTIGATION_RAISED' },
      }),
    ).toBe(1);
    const n = await prisma.notification.findFirstOrThrow({
      where: { orgId: c.p.orgId, type: 'INVESTIGATION_RAISED' },
    });
    expect(n.payload).toMatchObject({ link: `/app/trace/${c.z.code}` });
    expect(
      await prisma.auditEvent.count({
        where: { command: 'investigation.raise', entityType: 'INVESTIGATION_FLAG' },
      }),
    ).toBeGreaterThanOrEqual(4);
    // Alerts show in the trace; raising again finds nothing new.
    expect((await trace(c.p, c.s1.code ?? '', 'UP')).nodes[0]?.alert).toBe('UNDER_INVESTIGATION');
    expect(
      await codeOf(
        runCommand(
          'investigation.raise',
          { rootLotId: c.z.lotId, reason: 'Lead complaint from a customer' },
          ctxOf(qa, ['QA_MANAGER']),
        ),
      ),
    ).toBe('E_VALIDATION');
  });

  it('only an org in the lineage may raise; the raiser or the holder may clear', async () => {
    const c = await chain();
    const stranger = await newOrg('Stranger');
    expect(
      await codeOf(
        runCommand(
          'investigation.raise',
          { rootLotId: c.z.lotId, reason: 'not my lineage at all' },
          ctxOf(stranger),
        ),
      ),
    ).toBe('E_NOT_FOUND');
    const out = (
      await runCommand(
        'investigation.raise',
        { rootLotId: c.z.lotId, reason: 'Lead complaint from a customer' },
        ctxOf(c.q),
      )
    ).data as InvestigationRaiseDTO;
    const flagOnS1 = out.flagIds[out.flaggedLotIds.indexOf(c.s1.id)] ?? '';
    expect(
      await codeOf(
        runCommand(
          'investigation.clear',
          { flagId: flagOnS1, reason: 'stranger clearing it' },
          ctxOf(stranger),
        ),
      ),
    ).toBe('E_NOT_FOUND');
    // P holds S1: it may clear the flag Q raised on it.
    await runCommand(
      'investigation.clear',
      { flagId: flagOnS1, reason: 'Our retained sample is clean' },
      ctxOf(c.p),
    );
    expect(
      await codeOf(
        runCommand(
          'investigation.clear',
          { flagId: flagOnS1, reason: 'Our retained sample is clean' },
          ctxOf(c.p),
        ),
      ),
    ).toBe('E_CONFLICT_VERSION');
    // Q closes the rest of its investigation in one go.
    const cleared = (
      await runCommand(
        'investigation.clear',
        { rootLotId: c.z.lotId, reason: 'Complaint not confirmed' },
        ctxOf(c.q),
      )
    ).data as { clearedFlagIds: string[] };
    expect(cleared.clearedFlagIds).toHaveLength(3);
    expect(
      await prisma.investigationFlag.count({ where: { rootLotId: c.z.lotId, status: 'OPEN' } }),
    ).toBe(0);
  });
});

describe('lot.recall (RESERVED)', () => {
  it('holder QA only; terminal; the Copilot cannot; recalled lots are skipped by investigations and refused by operations (R6)', async () => {
    const c = await chain();
    const qa = await colleague(c.q, ['QA_MANAGER']);
    expect(
      await codeOf(
        runCommand(
          'lot.recall',
          { lotId: c.z.lotId, reason: 'Lead above limit confirmed' },
          ctxOf(qa, ['QA_MANAGER'], 'COPILOT'),
        ),
      ),
    ).toBe('E_RESERVED_HUMAN_ONLY');
    expect(
      await codeOf(
        runCommand(
          'lot.recall',
          { lotId: c.z.lotId, reason: 'Lead above limit confirmed' },
          ctxOf(c.p, ['QA_MANAGER']),
        ),
      ),
    ).toBe('E_NOT_HOLDER');
    expect(
      await codeOf(
        runCommand(
          'lot.recall',
          { lotId: c.z.lotId, reason: 'Lead above limit confirmed' },
          ctxOf(qa, ['PROCESSOR']),
        ),
      ),
    ).toBe('E_FORBIDDEN');
    await runCommand(
      'investigation.raise',
      { rootLotId: c.z.lotId, reason: 'Lead complaint from a customer' },
      ctxOf(c.p),
    );
    const recalled = await runCommand(
      'lot.recall',
      { lotId: c.z.lotId, reason: 'Lead above limit confirmed' },
      ctxOf(qa, ['QA_MANAGER']),
    );
    expect((recalled.data as { alert: string }).alert).toBe('RECALLED');
    expect(
      await prisma.notification.count({ where: { orgId: c.p.orgId, type: 'LOT_RECALLED' } }),
    ).toBe(1);
    expect(
      await codeOf(
        runCommand(
          'lot.recall',
          { lotId: c.z.lotId, reason: 'Lead above limit confirmed' },
          ctxOf(qa, ['QA_MANAGER']),
        ),
      ),
    ).toBe('E_CONFLICT_VERSION');
    expect(
      await codeOf(
        runCommand('operation.split', { lotId: c.z.lotId, outputsKg: ['1'] }, ctxOf(c.q)),
      ),
    ).toBe('E_LOT_NOT_USABLE');
    expect((await impact(c.q, c.z.code)).rows.find((r) => r.lotId === c.z.lotId)?.alert).toBe(
      'RECALLED',
    );
    const again = (
      await runCommand(
        'investigation.raise',
        { rootLotId: c.z.lotId, reason: 'Second complaint on this lot' },
        ctxOf(c.q),
      )
    ).data as InvestigationRaiseDTO;
    expect(again.skipped.recalled).toBe(1);
    expect(again.flaggedLotIds).not.toContain(c.z.lotId);
  });
});
