import { describe, expect, it } from 'vitest';

import { limitLabel, missingRequired, parseResult, rowFromResult, toDraft } from './results';

const P = (over: Record<string, unknown> = {}) =>
  ({
    id: 'p1',
    code: 'PB',
    name: 'Lead (Pb)',
    unit: 'ppm',
    method: 'ICP-MS',
    limitType: 'MAX',
    min: null,
    max: '10.0',
    requirement: 'REQUIRED',
    displayOrder: 0,
    ...over,
  }) as never;

describe('results entry helpers', () => {
  it('parses numbers, < LOQ and text', () => {
    expect(parseResult('')).toEqual({ kind: 'empty' });
    expect(parseResult(' 14.2 ')).toEqual({ kind: 'number', valueNum: '14.2' });
    expect(parseResult('<0.2')).toEqual({ kind: 'loq', loq: '0.2' });
    expect(parseResult('< 0.2')).toEqual({ kind: 'loq', loq: '0.2' });
    expect(parseResult('Absent')).toEqual({ kind: 'text', valueText: 'Absent' });
  });

  it('labels limits like the canvas', () => {
    expect(limitLabel(P())).toBe('MAX ≤ 10.0 ppm');
    expect(limitLabel(P({ limitType: 'RANGE', min: '5', max: '8', unit: '%' }))).toBe(
      'RANGE 5–8 %',
    );
    expect(limitLabel(P({ limitType: 'REPORT_ONLY' }))).toBeNull();
  });

  it('builds the draft from filled rows only; < LOQ becomes "< LOQ" + loq', () => {
    const params = [P(), P({ id: 'p2', code: 'CD' }), P({ id: 'p3', code: 'TAMC' })];
    const draft = toDraft(params, {
      p1: { text: '14.2', method: 'ICP-MS', notTested: false, remark: '' },
      p2: { text: '<0.2', method: '', notTested: false, remark: '' },
      p3: { text: '', method: 'Plate count', notTested: true, remark: '' },
    });
    expect(draft).toEqual([
      { parameterId: 'p1', unit: 'ppm', method: 'ICP-MS', notTested: false, valueNum: '14.2' },
      {
        parameterId: 'p2',
        unit: 'ppm',
        method: 'ICP-MS',
        notTested: false,
        valueText: '< LOQ',
        loq: '0.2',
      },
    ]);
    expect(missingRequired(params, {}).map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);
    // R9: a required parameter marked "not tested" (even with a reason) is still MISSING.
    expect(
      missingRequired(params, {
        p1: { text: '1', method: 'm', notTested: false, remark: '' },
        p2: { text: '', method: 'm', notTested: true, remark: 'Instrument down' },
      }).map((p) => p.id),
    ).toEqual(['p2', 'p3']);
  });

  it('round-trips a saved < LOQ result back to "<0.2"', () => {
    expect(
      rowFromResult({
        valueNum: null,
        valueText: '< LOQ',
        loq: '0.2',
        method: 'ICP-MS',
        notTested: false,
        remark: null,
      }).text,
    ).toBe('<0.2');
  });
});

describe('amendment diff', () => {
  it('compares v(n−1) and v(n) per parameter and marks the changed ones', async () => {
    const { diffResults } = await import('./results');
    const r = (parameterId: string, valueNum: string | null, extra = {}) => ({
      parameterId,
      valueNum,
      valueText: null,
      loq: null,
      method: 'm',
      notTested: false,
      remark: null,
      ...extra,
    });
    const params = [P(), P({ id: 'p2', code: 'AS' }), P({ id: 'p3', code: 'TAMC' })];
    const d = diffResults(
      params,
      [r('p1', '14.2'), r('p2', '1.1')],
      [r('p1', '14.1'), r('p2', '1.1'), r('p3', '8200')],
      'not tested',
    );
    expect(d.map((x) => [x.code, x.before, x.after, x.changed])).toEqual([
      ['PB', '14.2', '14.1', true],
      ['AS', '1.1', '1.1', false],
      ['TAMC', '—', '8200', true],
    ]);
  });
});
