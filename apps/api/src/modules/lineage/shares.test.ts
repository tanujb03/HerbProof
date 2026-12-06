import { describe, expect, it } from 'vitest';

import { toPercent, upstreamShares } from './shares.js';

const pct = (m: Map<string, { n: bigint; d: bigint }>, k: string) => {
  const f = m.get(k);
  return f ? toPercent(f) : undefined;
};

describe('upstreamShares', () => {
  it('merge: each input contributes its grams over the total', () => {
    const s = upstreamShares('M', [
      { parent: 'A', child: 'M', qtyG: 60_000n },
      { parent: 'B', child: 'M', qtyG: 40_000n },
    ]);
    expect([pct(s, 'M'), pct(s, 'A'), pct(s, 'B')]).toEqual(['100.0', '60.0', '40.0']);
  });

  it('chains multiply and diamonds add up (exactly, no floats)', () => {
    // S1 → X (1/3 of X), S2 → X (2/3); X → P with Y (X gives 3 of P's 4 parts); S1 → Y.
    const s = upstreamShares('P', [
      { parent: 'S1', child: 'X', qtyG: 1n },
      { parent: 'S2', child: 'X', qtyG: 2n },
      { parent: 'X', child: 'P', qtyG: 3n },
      { parent: 'Y', child: 'P', qtyG: 1n },
      { parent: 'S1', child: 'Y', qtyG: 7n },
    ]);
    // S1 = 3/4·1/3 + 1/4·1 = 1/2; S2 = 3/4·2/3 = 1/2.
    expect([pct(s, 'X'), pct(s, 'Y'), pct(s, 'S1'), pct(s, 'S2')]).toEqual([
      '75.0',
      '25.0',
      '50.0',
      '50.0',
    ]);
  });

  it('rounds half up to one decimal', () => {
    expect(toPercent({ n: 1n, d: 3n })).toBe('33.3');
    expect(toPercent({ n: 2n, d: 3n })).toBe('66.7');
    expect(toPercent({ n: 1n, d: 2000n })).toBe('0.1'); // 0.05 % → 0.1
    expect(toPercent({ n: 0n, d: 1n })).toBe('0.0');
  });
});
