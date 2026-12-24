import { describe, expect, it } from 'vitest';

import { typedShare } from './confirm';

describe('typed-name confirm fill', () => {
  it('grows with each matching character and stops at a mismatch', () => {
    expect(typedShare('Sunil D.', '')).toBe(0);
    expect(typedShare('Sunil D.', 'Sun')).toBeCloseTo(3 / 8);
    expect(typedShare('Sunil D.', 'Sunil D.')).toBe(1);
    expect(typedShare('Sunil D.', 'Sux')).toBeCloseTo(2 / 8);
    expect(typedShare('', 'x')).toBe(0);
  });
});
