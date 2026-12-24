import { describe, expect, it } from 'vitest';

import { limitText, toEditable, toInput } from './specs';

const pb = {
  id: '0195a0d0-0000-7000-8000-000000000001',
  code: 'PB',
  name: 'Lead',
  unit: 'ppm',
  method: 'ICP-MS',
  limitType: 'MAX' as const,
  min: null,
  max: '10',
  requirement: 'REQUIRED' as const,
  displayOrder: 0,
};

describe('spec editor helpers', () => {
  it('round-trips a parameter', () => {
    expect(toInput(toEditable(pb))).toEqual({
      code: 'PB',
      name: 'Lead',
      method: 'ICP-MS',
      unit: 'ppm',
      limitType: 'MAX',
      min: null,
      max: '10',
      requirement: 'REQUIRED',
    });
  });
  it('sends only the limits a rule takes', () => {
    const r = { ...toEditable(pb), min: '2', max: '10' };
    expect(toInput({ ...r, limitType: 'MAX' })).toMatchObject({ min: null, max: '10' });
    expect(toInput({ ...r, limitType: 'MIN' })).toMatchObject({ min: '2', max: null });
    expect(toInput({ ...r, limitType: 'RANGE' })).toMatchObject({ min: '2', max: '10' });
    expect(toInput({ ...r, limitType: 'REPORT_ONLY' })).toMatchObject({ min: null, max: null });
  });
  it('writes limits as ≤ / ≥ / range / —', () => {
    expect(limitText(pb)).toBe('≤ 10');
    expect(limitText({ limitType: 'MIN', min: '15', max: null })).toBe('≥ 15');
    expect(limitText({ limitType: 'RANGE', min: '0.5', max: '1.2' })).toBe('0.5 – 1.2');
    expect(limitText({ limitType: 'REPORT_ONLY', min: null, max: null })).toBe('—');
  });
  it('a new row defaults to a required MAX', () => {
    expect(toEditable(null)).toMatchObject({ limitType: 'MAX', requirement: 'REQUIRED', code: '' });
  });
});
