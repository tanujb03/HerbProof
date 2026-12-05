// Property test (SDD §11): random sequences of create/merge/split/process/sample/dispatch/receive/
// dispose with valid AND invalid quantities. Invariant after every step:
//   Σ lots.qty_g + Σ losses + Σ samples = Σ initial SOURCE qty
// Invalid steps must throw and leave the state unchanged. 1,000 runs in CI; PROP_RUNS=10000 locally.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { AppError } from '../../core/errors/AppError.js';

import {
  assertDispatchable,
  planDispose,
  planMerge,
  planProcess,
  planReceive,
  planSample,
  planSplit,
  type LotState,
  type Plan,
} from './ledger.js';

const RUNS = Number(process.env.PROP_RUNS ?? 1000);
const ORGS = ['org-a', 'org-b'] as const;
const MATERIALS = ['m1', 'm2'] as const;

interface State {
  lots: LotState[];
  transfers: { lotId: string; dispatchedG: bigint; toOrg: string }[];
  lossG: bigint;
  sampleG: bigint;
  sourceG: bigint;
  seq: number;
}

const total = (s: State) => s.lots.reduce((a, l) => a + l.qtyG, 0n) + s.lossG + s.sampleG;

/** Apply a plan's effects to a copy of the state (outputs become new ACTIVE lots unless overridden). */
function applyPlan(
  s: State,
  plan: Plan,
  actor: string,
  base: LotState,
  statuses?: LotState['status'][],
): State {
  const lots = s.lots.map((l) => {
    const c = plan.consumed.find((x) => x.lotId === l.id);
    return c
      ? { ...l, qtyG: c.remainingG, status: c.remainingG === 0n ? ('DEPLETED' as const) : l.status }
      : l;
  });
  let seq = s.seq;
  for (const [i, o] of plan.outputs.entries()) {
    lots.push({
      ...base,
      id: `L${String(++seq)}`,
      qtyG: o.qtyG,
      holderOrgId: actor,
      status: statuses?.[i] ?? 'ACTIVE',
      recalledAt: null,
    });
  }
  return {
    ...s,
    lots,
    seq,
    lossG: s.lossG + plan.losses.reduce((a, l) => a + l.qtyG, 0n),
    sampleG: s.sampleG + plan.samplesG,
  };
}

type Step =
  | { kind: 'create'; org: number; material: number; qty: bigint }
  | { kind: 'merge'; org: number; picks: number[] }
  | { kind: 'split'; org: number; pick: number; outs: bigint[] }
  | {
      kind: 'process';
      org: number;
      picks: number[];
      takes: bigint[];
      lossPct: number;
      skewG: bigint;
    }
  | { kind: 'sample'; org: number; pick: number; qty: bigint }
  | { kind: 'dispatch'; org: number; pick: number }
  | { kind: 'receive'; pick: number; receivedPct: number; damagedPct: number; overG: bigint }
  | { kind: 'dispose'; org: number; pick: number; parts: number; offG: bigint }
  | { kind: 'recall'; pick: number };

const qty = fc.bigInt({ min: 1n, max: 500_000_000n });
const smallSkew = fc.oneof(
  fc.constant(0n),
  fc.constant(0n),
  fc.constant(0n),
  fc.bigInt({ min: -3n, max: 3n }),
);
const stepArb: fc.Arbitrary<Step> = fc.oneof(
  fc.record({ kind: fc.constant('create' as const), org: fc.nat(1), material: fc.nat(1), qty }),
  fc.record({
    kind: fc.constant('merge' as const),
    org: fc.nat(1),
    picks: fc.array(fc.nat(30), { minLength: 1, maxLength: 4 }),
  }),
  fc.record({
    kind: fc.constant('split' as const),
    org: fc.nat(1),
    pick: fc.nat(30),
    outs: fc.array(fc.bigInt({ min: -5n, max: 300_000_000n }), { minLength: 0, maxLength: 4 }),
  }),
  fc.record({
    kind: fc.constant('process' as const),
    org: fc.nat(1),
    picks: fc.array(fc.nat(30), { minLength: 1, maxLength: 3 }),
    takes: fc.array(fc.bigInt({ min: 0n, max: 600_000_000n }), { minLength: 3, maxLength: 3 }),
    lossPct: fc.nat(60),
    skewG: smallSkew,
  }),
  fc.record({
    kind: fc.constant('sample' as const),
    org: fc.nat(1),
    pick: fc.nat(30),
    qty: fc.bigInt({ min: -2n, max: 600_000n }),
  }),
  fc.record({ kind: fc.constant('dispatch' as const), org: fc.nat(1), pick: fc.nat(30) }),
  fc.record({
    kind: fc.constant('receive' as const),
    pick: fc.nat(10),
    receivedPct: fc.nat(100),
    damagedPct: fc.nat(20),
    overG: smallSkew,
  }),
  fc.record({
    kind: fc.constant('dispose' as const),
    org: fc.nat(1),
    pick: fc.nat(30),
    parts: fc.integer({ min: 1, max: 3 }),
    offG: smallSkew,
  }),
  fc.record({ kind: fc.constant('recall' as const), pick: fc.nat(30) }),
);

const pct = (g: bigint, p: number) => (g * BigInt(p)) / 100n;

/** One step. Throws AppError on any rule violation; never mutates `s`. */
function step(s: State, st: Step): State {
  const at = (i: number) => s.lots[i % Math.max(1, s.lots.length)];
  switch (st.kind) {
    case 'create': {
      const id = `S${String(s.seq + 1)}`;
      const lot: LotState = {
        id,
        qtyG: st.qty,
        status: 'ACTIVE',
        holderOrgId: ORGS[st.org] ?? 'org-a',
        recalledAt: null,
        materialId: MATERIALS[st.material] ?? 'm1',
        form: 'FRESH',
      };
      return { ...s, seq: s.seq + 1, lots: [...s.lots, lot], sourceG: s.sourceG + st.qty };
    }
    case 'merge': {
      const inputs = st.picks.map(at).filter((l): l is LotState => l !== undefined);
      const plan = planMerge(ORGS[st.org] ?? 'org-a', inputs);
      return applyPlan(s, plan, ORGS[st.org] ?? 'org-a', inputs[0] as LotState);
    }
    case 'split': {
      const lot = at(st.pick);
      if (!lot) throw new AppError('E_NOT_FOUND');
      const plan = planSplit(ORGS[st.org] ?? 'org-a', lot, st.outs);
      return applyPlan(s, plan, ORGS[st.org] ?? 'org-a', lot);
    }
    case 'process': {
      const inputs = st.picks
        .map(at)
        .filter((l): l is LotState => l !== undefined)
        .map((lot, i) => ({ lot, takeG: st.takes[i] ?? 0n }));
      const inG = inputs.reduce((a, i) => a + i.takeG, 0n);
      const lossG = pct(inG, st.lossPct);
      const outG = inG - lossG + st.skewG; // skew ≠ 0 must be refused (R2)
      const plan = planProcess(
        ORGS[st.org] ?? 'org-a',
        inputs,
        outG,
        lossG > 0n ? [{ category: 'MOISTURE', qtyG: lossG }] : [],
      );
      return applyPlan(s, plan, ORGS[st.org] ?? 'org-a', {
        ...(inputs[0]?.lot as LotState),
        form: 'POWDER',
      });
    }
    case 'sample': {
      const lot = at(st.pick);
      if (!lot) throw new AppError('E_NOT_FOUND');
      return applyPlan(
        s,
        planSample(ORGS[st.org] ?? 'org-a', lot, st.qty),
        ORGS[st.org] ?? 'org-a',
        lot,
      );
    }
    case 'dispatch': {
      const lot = at(st.pick);
      if (!lot) throw new AppError('E_NOT_FOUND');
      const from = ORGS[st.org] ?? 'org-a';
      assertDispatchable(from, lot);
      const toOrg = from === 'org-a' ? 'org-b' : 'org-a';
      return {
        ...s,
        lots: s.lots.map((l) => (l.id === lot.id ? { ...l, status: 'IN_TRANSIT' as const } : l)),
        transfers: [...s.transfers, { lotId: lot.id, dispatchedG: lot.qtyG, toOrg }],
      };
    }
    case 'receive': {
      const t = s.transfers[st.pick % Math.max(1, s.transfers.length)];
      const lot = t && s.lots.find((l) => l.id === t.lotId);
      if (!t || !lot) throw new AppError('E_NOT_FOUND');
      const damaged = pct(t.dispatchedG, st.damagedPct);
      const received = pct(t.dispatchedG - damaged, st.receivedPct) + st.overG;
      const r = planReceive(lot, t.dispatchedG, received, damaged);
      const lossG = r.losses.reduce((a, l) => a + l.qtyG, 0n);
      return {
        ...s,
        lossG: s.lossG + lossG,
        transfers: s.transfers.filter((x) => x !== t),
        lots: s.lots.map((l) =>
          l.id === lot.id
            ? {
                ...l,
                qtyG: r.receivedG,
                status: r.receivedG === 0n ? ('DEPLETED' as const) : ('ACTIVE' as const),
                holderOrgId: t.toOrg,
              }
            : l,
        ),
      };
    }
    case 'dispose': {
      const lot = at(st.pick);
      if (!lot) throw new AppError('E_NOT_FOUND');
      if (lot.status !== 'ACTIVE') throw new AppError('E_LOT_NOT_USABLE');
      const parts = Array.from({ length: st.parts }, (_, i) =>
        i < st.parts - 1 ? lot.qtyG / BigInt(st.parts) : 0n,
      );
      parts[parts.length - 1] = lot.qtyG - parts.slice(0, -1).reduce((a, g) => a + g, 0n) + st.offG;
      const plan = planDispose(ORGS[0], lot, lot.qtyG, parts);
      return applyPlan(s, plan, lot.holderOrgId, lot, ['ACTIVE', 'QUARANTINED', 'REJECTED']);
    }
    case 'recall': {
      const lot = at(st.pick);
      if (!lot) throw new AppError('E_NOT_FOUND');
      return {
        ...s,
        lots: s.lots.map((l) => (l.id === lot.id ? { ...l, recalledAt: new Date(0) } : l)),
      };
    }
  }
}

const snapshot = (s: State) =>
  JSON.stringify(s, (_k, v: unknown) => (typeof v === 'bigint' ? `${v.toString()}n` : v));

describe('mass conservation under random operation sequences (property)', () => {
  it(`Σ lots + losses + samples = Σ SOURCE after every step (${String(RUNS)} runs)`, () => {
    let applied = 0;
    let refused = 0;
    fc.assert(
      fc.property(fc.array(stepArb, { minLength: 1, maxLength: 40 }), (steps) => {
        let s: State = { lots: [], transfers: [], lossG: 0n, sampleG: 0n, sourceG: 0n, seq: 0 };
        for (const st of steps) {
          const before = snapshot(s);
          try {
            s = step(s, st);
            applied++;
          } catch (e) {
            if (!(e instanceof AppError)) throw e; // only rule violations may be thrown
            refused++;
            expect(snapshot(s)).toBe(before); // invalid steps leave the state unchanged
          }
          expect(total(s)).toBe(s.sourceG);
          expect(s.lots.every((l) => l.qtyG >= 0n)).toBe(true);
        }
      }),
      { numRuns: RUNS },
    );
    // Both kinds of step must actually be exercised.
    expect(applied).toBeGreaterThan(RUNS);
    expect(refused).toBeGreaterThan(RUNS / 10);
  });
});
