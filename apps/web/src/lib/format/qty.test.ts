import { describe, expect, it } from 'vitest';

import { formatAge } from './date';
import { formatGrams, formatKg } from './qty';

describe('qty formatters', () => {
  it('grams → kg with exactly three decimals', () => {
    expect(formatKg('120000')).toBe('120.000 kg');
    expect(formatKg(179500n)).toBe('179.500 kg');
    expect(formatKg(1)).toBe('0.001 kg');
  });
  it('grams with Indian grouping', () => {
    expect(formatGrams(120000n)).toBe('1,20,000 g');
  });
});

describe('formatAge', () => {
  const now = new Date('2026-12-14T10:00:00Z');
  it('compact ages, then a date', () => {
    expect(formatAge('2026-12-14T09:59:30Z', now)).toBe('now');
    expect(formatAge('2026-12-14T09:55:00Z', now)).toBe('5m');
    expect(formatAge('2026-12-14T07:00:00Z', now)).toBe('3h');
    expect(formatAge('2026-12-12T10:00:00Z', now)).toBe('2d');
    expect(formatAge('2026-11-01T10:00:00Z', now)).toBe('01 Nov 2026');
  });
});
