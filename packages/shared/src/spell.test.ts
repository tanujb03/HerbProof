import { describe, expect, it } from 'vitest';

import { HI_0_99, MR_0_99, spellKg, spellNumber } from './spell.js';

describe('spellNumber', () => {
  it('has a word for every number 0–99 in hi and mr', () => {
    expect(HI_0_99).toHaveLength(100);
    expect(MR_0_99).toHaveLength(100);
    expect(new Set(HI_0_99).size).toBe(100);
    expect(new Set(MR_0_99).size).toBe(100);
  });

  it.each([
    [0, 'zero'],
    [7, 'seven'],
    [21, 'twenty-one'],
    [100, 'one hundred'],
    [120, 'one hundred twenty'],
    [1005, 'one thousand five'],
    [172_500, 'one hundred seventy-two thousand five hundred'],
    [999_999, 'nine hundred ninety-nine thousand nine hundred ninety-nine'],
  ])('en %i → %s', (n, words) => {
    expect(spellNumber(n, 'en')).toBe(words);
  });

  it.each([
    [120, 'एक सौ बीस'],
    [1500, 'एक हज़ार पाँच सौ'],
    [172_000, 'एक लाख बहत्तर हज़ार'],
    [999_999, 'नौ लाख निन्यानवे हज़ार नौ सौ निन्यानवे'],
  ])('hi %i → %s', (n, words) => {
    expect(spellNumber(n, 'hi')).toBe(words);
  });

  it.each([
    [100, 'शंभर'],
    [120, 'एकशे वीस'],
    [250, 'दोनशे पन्नास'],
    [172_000, 'एक लाख बाहत्तर हजार'],
    [999_999, 'नऊ लाख नव्व्याण्णव हजार नऊशे नव्व्याण्णव'],
  ])('mr %i → %s', (n, words) => {
    expect(spellNumber(n, 'mr')).toBe(words);
  });

  it('refuses out-of-range input', () => {
    expect(() => spellNumber(1_000_000, 'en')).toThrow(RangeError);
    expect(() => spellNumber(1.5, 'en')).toThrow(RangeError);
  });
});

describe('spellKg', () => {
  it('spells kilograms and grams', () => {
    expect(spellKg(120_000n, 'en')).toBe('one hundred twenty kilograms');
    expect(spellKg(1_000n, 'en')).toBe('one kilogram');
    expect(spellKg(120_500n, 'en')).toBe('one hundred twenty kilograms and five hundred grams');
    expect(spellKg(500n, 'en')).toBe('five hundred grams');
    expect(spellKg(120_000n, 'hi')).toBe('एक सौ बीस किलोग्राम');
    expect(spellKg(120_500n, 'mr')).toBe('एकशे वीस किलोग्रॅम आणि पाचशे ग्रॅम');
    expect(spellKg(999_999_999n, 'en')).toBe(
      'nine hundred ninety-nine thousand nine hundred ninety-nine kilograms and nine hundred ninety-nine grams',
    );
  });

  it('refuses more than 999,999.999 kg and negatives', () => {
    expect(() => spellKg(1_000_000_000n, 'en')).toThrow(RangeError);
    expect(() => spellKg(-1n, 'hi')).toThrow(RangeError);
  });
});
