import { describe, expect, it } from 'vitest';

import { compareDecimal, DECIMAL_RE, normalizeDecimal } from './decimal.js';

describe('decimal', () => {
  it.each([
    ['1', '2', -1],
    ['2.5', '2.50', 0],
    ['0.1', '0.09', 1],
    ['-1', '0', -1],
    ['-0.5', '-0.25', -1],
    ['10', '9.99999999', 1],
  ] as const)('compareDecimal(%s, %s) = %i', (a, b, r) => {
    expect(compareDecimal(a, b)).toBe(r);
  });

  it('normalizes', () => {
    expect(normalizeDecimal('1.500')).toBe('1.5');
    expect(normalizeDecimal('007')).toBe('7');
    expect(normalizeDecimal('-0.000')).toBe('0');
    expect(normalizeDecimal('0.10')).toBe('0.1');
  });

  it('accepts only plain decimals', () => {
    for (const ok of ['0', '12.5', '-3.25', '0.00000001']) expect(DECIMAL_RE.test(ok)).toBe(true);
    for (const bad of ['1e3', '1.', '.5', '1,5', '1.123456789', ''])
      expect(DECIMAL_RE.test(bad)).toBe(false);
  });
});
