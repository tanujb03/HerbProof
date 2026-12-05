import { describe, expect, it } from 'vitest';

import { AppError } from '../../core/errors/AppError.js';

import {
  planDispose,
  planMerge,
  planProcess,
  planReceive,
  planSample,
  planSplit,
  type LotState,
} from './ledger.js';

const ORG = 'org-a';
const lot = (id: string, qtyG: bigint, over: Partial<LotState> = {}): LotState => ({
  id,
  qtyG,
  status: 'ACTIVE',
  holderOrgId: ORG,
  recalledAt: null,
  materialId: 'm1',
  form: 'FRESH',
  ...over,
});
const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e instanceof AppError ? e.code : 'OTHER';
  }
  return 'NONE';
};

describe('planMerge', () => {
  it('consumes whole inputs into one output with one edge per input', () => {
    const p = planMerge(ORG, [lot('a', 60_000n), lot('b', 40_000n)]);
    expect(p.outputs).toEqual([{ qtyG: 100_000n }]);
    expect(p.consumed.map((c) => c.remainingG)).toEqual([0n, 0n]);
    expect(p.edges.map((e) => e.qtyG)).toEqual([60_000n, 40_000n]);
  });
  it('refuses one input, duplicates, mixed material/form, foreign or unusable lots', () => {
    expect(code(() => planMerge(ORG, [lot('a', 1n)]))).toBe('E_VALIDATION');
    expect(code(() => planMerge(ORG, [lot('a', 1n), lot('a', 1n)]))).toBe('E_VALIDATION');
    expect(code(() => planMerge(ORG, [lot('a', 1n), lot('b', 1n, { materialId: 'm2' })]))).toBe(
      'E_VALIDATION',
    );
    expect(code(() => planMerge(ORG, [lot('a', 1n), lot('b', 1n, { form: 'POWDER' })]))).toBe(
      'E_VALIDATION',
    );
    expect(code(() => planMerge(ORG, [lot('a', 1n), lot('b', 1n, { holderOrgId: 'x' })]))).toBe(
      'E_NOT_HOLDER',
    );
    expect(
      code(() => planMerge(ORG, [lot('a', 1n), lot('b', 1n, { status: 'QUARANTINED' })])),
    ).toBe('E_LOT_NOT_USABLE');
  });
});

describe('planSplit', () => {
  it('keeps the remainder in the input', () => {
    const p = planSplit(ORG, lot('a', 10_000n), [3_000n, 2_000n]);
    expect(p.consumed).toEqual([{ lotId: 'a', qtyG: 5_000n, remainingG: 5_000n }]);
    expect(p.edges.map((e) => [e.outputIndex, e.qtyG])).toEqual([
      [0, 3_000n],
      [1, 2_000n],
    ]);
  });
  it('R1: refuses taking more than the lot has; zero outputs are invalid', () => {
    expect(code(() => planSplit(ORG, lot('a', 10_000n), [6_000n, 4_001n]))).toBe(
      'E_QTY_EXCEEDS_AVAILABLE',
    );
    expect(code(() => planSplit(ORG, lot('a', 10_000n), [0n]))).toBe('E_VALIDATION');
    expect(code(() => planSplit(ORG, lot('a', 10_000n), []))).toBe('E_VALIDATION');
  });
});

describe('planProcess', () => {
  it('R2: balances exactly and allocates edges proportionally (sum = output)', () => {
    const p = planProcess(
      ORG,
      [
        { lot: lot('a', 120_000n), takeG: 120_000n },
        { lot: lot('b', 80_000n), takeG: 80_000n },
      ],
      170_000n,
      [{ category: 'MOISTURE', qtyG: 30_000n }],
    );
    expect(p.edges.map((e) => e.qtyG)).toEqual([102_000n, 68_000n]);
    expect(p.edges.reduce((a, e) => a + e.qtyG, 0n)).toBe(170_000n);
  });
  it('R2: an unbalanced process is E_MASS_BALANCE with diffG', () => {
    try {
      planProcess(ORG, [{ lot: lot('a', 100_000n), takeG: 100_000n }], 80_000n, [
        { category: 'DUST', qtyG: 19_999n },
      ]);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(AppError);
      expect((e as AppError).code).toBe('E_MASS_BALANCE');
      expect((e as AppError).details).toMatchObject({ diffG: '1' });
    }
  });
  it('transit losses are not processing losses', () => {
    expect(
      code(() =>
        planProcess(ORG, [{ lot: lot('a', 100n), takeG: 100n }], 90n, [
          { category: 'TRANSIT_DAMAGE', qtyG: 10n },
        ]),
      ),
    ).toBe('E_VALIDATION');
  });
});

describe('planSample / planReceive / planDispose', () => {
  it('sample moves grams out of the lot', () => {
    expect(planSample(ORG, lot('a', 180_000n), 500n).consumed[0]?.remainingG).toBe(179_500n);
  });
  it('receive: shortage = dispatched − received − damaged; over-receipt refused', () => {
    const r = planReceive(lot('a', 185_000n, { status: 'IN_TRANSIT' }), 185_000n, 180_000n, 5_000n);
    expect(r).toMatchObject({ shortageG: 0n, damagedG: 5_000n });
    expect(code(() => planReceive(lot('a', 1n, { status: 'IN_TRANSIT' }), 100n, 90n, 11n))).toBe(
      'E_QTY_EXCEEDS_AVAILABLE',
    );
    expect(code(() => planReceive(lot('a', 1n), 100n, 90n, 0n))).toBe('E_LOT_NOT_USABLE');
  });
  it('dispose: allocations must sum to the reviewed quantity (R5)', () => {
    expect(
      planDispose(ORG, lot('a', 179_500n), 179_500n, [150_000n, 29_500n]).outputs,
    ).toHaveLength(2);
    expect(code(() => planDispose(ORG, lot('a', 179_500n), 179_500n, [150_000n, 29_000n]))).toBe(
      'E_DISPOSITION_SUM',
    );
  });
  it('R6: recalled and non-ACTIVE lots cannot be sampled', () => {
    for (const status of ['DRAFT', 'QUARANTINED', 'REJECTED', 'DEPLETED', 'IN_TRANSIT'] as const) {
      expect(code(() => planSample(ORG, lot('a', 1000n, { status }), 1n))).toBe('E_LOT_NOT_USABLE');
    }
    expect(code(() => planSample(ORG, lot('a', 1000n, { recalledAt: new Date() }), 1n))).toBe(
      'E_LOT_NOT_USABLE',
    );
  });
});
