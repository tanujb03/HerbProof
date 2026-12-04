import { describe, expect, it } from 'vitest';

import { gramsToKgString, kgToGrams, quintalToGrams } from './units.js';

describe('kgToGrams', () => {
  it.each([
    ['0.001', 1n],
    ['120', 120_000n],
    ['120.5', 120_500n],
    ['120.50', 120_500n],
    ['0', 0n],
    ['185.000', 185_000n],
    ['  42.125 ', 42_125n],
    ['9007199254740993', 9_007_199_254_740_993_000n], // beyond Number.MAX_SAFE_INTEGER, still exact
  ])('parses %j', (input, expected) => {
    expect(kgToGrams(input)).toBe(expected);
  });

  it('accepts safe numbers', () => {
    expect(kgToGrams(179.5)).toBe(179_500n);
    expect(kgToGrams(0)).toBe(0n);
  });

  it.each(['1e3', '-1', '1.2345', '', 'abc', '1.', '.5', '+1', '1,5', '0x10'])(
    'rejects %j',
    (input) => {
      expect(() => kgToGrams(input)).toThrow(RangeError);
    },
  );

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -0.5, 1e21])('rejects number %d', (input) => {
    expect(() => kgToGrams(input)).toThrow(RangeError);
  });
});

describe('gramsToKgString', () => {
  it.each([
    [120_000n, '120.000'],
    [1n, '0.001'],
    [0n, '0.000'],
    [179_500n, '179.500'],
    [-5_000n, '-5.000'],
  ])('formats %s', (input, expected) => {
    expect(gramsToKgString(input)).toBe(expected);
  });

  it('round-trips with kgToGrams', () => {
    for (const kg of ['0.001', '29.5', '150', '1234567.891']) {
      expect(kgToGrams(gramsToKgString(kgToGrams(kg)))).toBe(kgToGrams(kg));
    }
  });
});

describe('quintalToGrams', () => {
  it.each([
    ['1', 100_000n],
    ['2.5', 250_000n],
    ['0.00001', 1n],
  ])('parses %j', (input, expected) => {
    expect(quintalToGrams(input)).toBe(expected);
  });

  it.each(['-1', '1e2', '0.000001'])('rejects %j', (input) => {
    expect(() => quintalToGrams(input)).toThrow(RangeError);
  });
});
