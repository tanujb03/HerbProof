import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { allocateProportionally, checkBalance } from './massBalance.js';

describe('checkBalance', () => {
  it('is exact: balanced, over and under', () => {
    expect(
      checkBalance({ inputs: [100_000n], outputs: [80_000n], losses: [20_000n] }),
    ).toMatchObject({ ok: true, diffG: 0n });
    expect(
      checkBalance({ inputs: [100_000n], outputs: [80_000n], losses: [19_999n] }),
    ).toMatchObject({ ok: false, diffG: 1n });
    expect(
      checkBalance({ inputs: [100_000n], outputs: [80_001n], losses: [20_000n] }),
    ).toMatchObject({ ok: false, diffG: -1n });
  });

  it('counts samples on the out side', () => {
    expect(
      checkBalance({ inputs: [180_000n], outputs: [179_500n], losses: [], samples: [500n] }).ok,
    ).toBe(true);
  });

  it('rejects negative amounts even if they balance', () => {
    expect(checkBalance({ inputs: [100n], outputs: [150n], losses: [-50n] }).ok).toBe(false);
  });
});

describe('allocateProportionally (largest remainder)', () => {
  it('splits exactly and proportionally', () => {
    expect(allocateProportionally(100n, [1n, 1n, 1n])).toEqual([34n, 33n, 33n]);
    expect(allocateProportionally(10n, [3n, 7n])).toEqual([3n, 7n]);
    expect(allocateProportionally(1n, [5n, 5n])).toEqual([1n, 0n]); // tie → earlier index
    expect(allocateProportionally(0n, [2n, 3n])).toEqual([0n, 0n]);
    expect(allocateProportionally(170_000n, [120_000n, 80_000n])).toEqual([102_000n, 68_000n]);
  });

  it('always sums to the total and stays within 1 g of the exact share (property)', () => {
    fc.assert(
      fc.property(
        fc.bigInt({ min: 0n, max: 10n ** 12n }),
        fc.array(fc.bigInt({ min: 1n, max: 10n ** 9n }), { minLength: 1, maxLength: 12 }),
        (total, weights) => {
          const parts = allocateProportionally(total, weights);
          const wSum = weights.reduce((a, b) => a + b, 0n);
          expect(parts.reduce((a, b) => a + b, 0n)).toBe(total);
          parts.forEach((p, i) => {
            const exactFloor = (total * (weights[i] ?? 0n)) / wSum;
            expect(p - exactFloor >= 0n && p - exactFloor <= 1n).toBe(true);
          });
        },
      ),
      { numRuns: 2000 },
    );
  });

  it('refuses invalid weights', () => {
    expect(() => allocateProportionally(10n, [0n, 0n])).toThrow(RangeError);
    expect(() => allocateProportionally(10n, [-1n, 2n])).toThrow(RangeError);
  });
});
