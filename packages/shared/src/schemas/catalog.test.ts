import { describe, expect, it } from 'vitest';

import { SpecParameterInput } from './catalog.js';

const param = (code: string) => ({
  code,
  name: 'Alcohol-soluble extractive',
  unit: '%',
  method: 'Gravimetric',
  limitType: 'MIN',
  min: '15',
  requirement: 'REQUIRED',
});

describe('spec parameter codes', () => {
  it('accept the demo specs’ longest code (26 characters) and up to 32', () => {
    expect(SpecParameterInput.safeParse(param('ALCOHOL_SOLUBLE_EXTRACTIVE')).success).toBe(true);
    expect(SpecParameterInput.safeParse(param(`A${'B'.repeat(31)}`)).success).toBe(true);
  });
  it('refuse lower case, a leading digit and 33+ characters', () => {
    for (const bad of ['pb', '1PB', `A${'B'.repeat(32)}`])
      expect(SpecParameterInput.safeParse(param(bad)).success).toBe(false);
  });
});
