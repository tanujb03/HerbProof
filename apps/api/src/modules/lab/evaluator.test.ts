// Table-driven tests for the spec evaluator (SDD §12.6, R9): every branch.
import { describe, expect, it } from 'vitest';

import {
  evaluate,
  ruleText,
  type EvalParameter,
  type EvalResult,
  type Verdict,
} from './evaluator.js';

const P = (over: Partial<EvalParameter> & Pick<EvalParameter, 'limitType'>): EvalParameter => ({
  id: 'p',
  code: 'X',
  name: 'X',
  unit: 'ppm',
  method: 'ICP-MS',
  min: null,
  max: null,
  requirement: 'REQUIRED',
  ...over,
});
const R = (over: Partial<EvalResult> = {}): EvalResult => ({
  parameterId: 'p',
  valueNum: null,
  valueText: null,
  unit: 'ppm',
  method: 'ICP-MS',
  lod: null,
  loq: null,
  notTested: false,
  ...over,
});

const MAX10 = P({ limitType: 'MAX', max: '10' });
const MIN2 = P({ limitType: 'MIN', min: '2.0' });
const RANGE = P({ limitType: 'RANGE', min: '5.0', max: '8.0' });
const REPORT = P({ limitType: 'REPORT_ONLY' });

type Case = [
  name: string,
  param: EvalParameter,
  result: EvalResult | undefined,
  verdict: Verdict,
  rule?: string,
];

const CASES: Case[] = [
  // 1. missing / not tested
  ['REQUIRED, no result → MISSING', MAX10, undefined, 'MISSING'],
  [
    'OPTIONAL, no result → NOT_TESTED',
    P({ limitType: 'MAX', max: '10', requirement: 'OPTIONAL' }),
    undefined,
    'NOT_TESTED',
  ],
  ['REQUIRED, not_tested → MISSING (never pass, R9)', MAX10, R({ notTested: true }), 'MISSING'],
  [
    'OPTIONAL, not_tested → NOT_TESTED',
    P({ limitType: 'MIN', min: '1', requirement: 'OPTIONAL' }),
    R({ notTested: true }),
    'NOT_TESTED',
  ],
  ['REPORT_ONLY REQUIRED, no result → MISSING', REPORT, undefined, 'MISSING'],
  // 2. unit / method mismatch (no conversions), even if the number would pass
  ['unit mismatch → INCONCLUSIVE', MAX10, R({ valueNum: '1', unit: 'mg/kg' }), 'INCONCLUSIVE'],
  ['method mismatch → INCONCLUSIVE', MAX10, R({ valueNum: '1', method: 'AAS' }), 'INCONCLUSIVE'],
  [
    'unit match ignores case and spacing',
    MAX10,
    R({ valueNum: '1', unit: ' PPM ', method: 'icp-ms' }),
    'CONFORMING',
  ],
  [
    'REPORT_ONLY with a unit mismatch → INCONCLUSIVE',
    REPORT,
    R({ valueNum: '3', unit: '%' }),
    'INCONCLUSIVE',
  ],
  // 3. report only
  [
    'REPORT_ONLY numeric → REPORTED',
    REPORT,
    R({ valueNum: '3.5' }),
    'REPORTED',
    'REPORT_ONLY · v2',
  ],
  ['REPORT_ONLY text → REPORTED', REPORT, R({ valueText: 'Complies' }), 'REPORTED'],
  ['REPORT_ONLY < LOQ → REPORTED', REPORT, R({ valueText: '< LOQ', loq: '0.2' }), 'REPORTED'],
  // 5. MAX
  ['MAX below → CONFORMING', MAX10, R({ valueNum: '9.99' }), 'CONFORMING', 'MAX ≤ 10 · v2'],
  ['MAX equal → CONFORMING (inclusive)', MAX10, R({ valueNum: '10.000' }), 'CONFORMING'],
  [
    'MAX above by the smallest step → NON_CONFORMING',
    MAX10,
    R({ valueNum: '10.00000001' }),
    'NON_CONFORMING',
  ],
  // MIN
  ['MIN above → CONFORMING', MIN2, R({ valueNum: '2.5' }), 'CONFORMING', 'MIN ≥ 2 · v2'],
  ['MIN equal → CONFORMING', MIN2, R({ valueNum: '2' }), 'CONFORMING'],
  ['MIN below → NON_CONFORMING', MIN2, R({ valueNum: '1.999' }), 'NON_CONFORMING'],
  // RANGE
  ['RANGE inside → CONFORMING', RANGE, R({ valueNum: '6.4' }), 'CONFORMING', 'RANGE 5–8 · v2'],
  ['RANGE at both ends → CONFORMING (low)', RANGE, R({ valueNum: '5' }), 'CONFORMING'],
  ['RANGE at both ends → CONFORMING (high)', RANGE, R({ valueNum: '8.0' }), 'CONFORMING'],
  ['RANGE below → NON_CONFORMING', RANGE, R({ valueNum: '4.99' }), 'NON_CONFORMING'],
  ['RANGE above → NON_CONFORMING', RANGE, R({ valueNum: '8.01' }), 'NON_CONFORMING'],
  [
    'negative values compare exactly',
    P({ limitType: 'MIN', min: '-1.5' }),
    R({ valueNum: '-1.25' }),
    'CONFORMING',
  ],
  // 4. < LOQ
  [
    '< LOQ, LOQ ≤ max → CONFORMING with a note',
    MAX10,
    R({ valueText: '< LOQ', loq: '0.2' }),
    'CONFORMING',
    'LOQ 0.2 ≤ max · v2',
  ],
  [
    '< LOQ, LOQ = max → CONFORMING',
    MAX10,
    R({ valueText: '<LOQ', loq: '10' }),
    'CONFORMING',
    'LOQ 10 ≤ max · v2',
  ],
  [
    '< LOQ, LOQ > max → INCONCLUSIVE',
    P({ limitType: 'MAX', max: '0.1' }),
    R({ valueText: '< loq', loq: '0.2' }),
    'INCONCLUSIVE',
    'LOQ 0.2 > max · v2',
  ],
  ['< LOQ without an LOQ → INCONCLUSIVE', MAX10, R({ valueText: '< LOQ' }), 'INCONCLUSIVE'],
  [
    '< LOQ vs MIN, LOQ ≤ min → NON_CONFORMING',
    MIN2,
    R({ valueText: '< LOQ', loq: '0.5' }),
    'NON_CONFORMING',
    'LOQ 0.5 ≤ min · v2',
  ],
  [
    '< LOQ vs MIN, LOQ > min → INCONCLUSIVE',
    MIN2,
    R({ valueText: '< LOQ', loq: '3' }),
    'INCONCLUSIVE',
    'LOQ 3 > min · v2',
  ],
  [
    '< LOQ vs RANGE, LOQ ≤ min → NON_CONFORMING',
    RANGE,
    R({ valueText: '< LOQ', loq: '1' }),
    'NON_CONFORMING',
  ],
  [
    '< LOQ vs RANGE, LOQ > min → INCONCLUSIVE',
    RANGE,
    R({ valueText: '< LOQ', loq: '6' }),
    'INCONCLUSIVE',
  ],
  // numeric required
  ['text value against a MAX → INCONCLUSIVE', MAX10, R({ valueText: 'Complies' }), 'INCONCLUSIVE'],
  [
    'a spec without its limit → INCONCLUSIVE',
    P({ limitType: 'MAX' }),
    R({ valueNum: '1' }),
    'INCONCLUSIVE',
  ],
];

describe('evaluate: one parameter (table)', () => {
  it.each(CASES)('%s', (_name, param, result, verdict, rule) => {
    const out = evaluate(
      { specVersionId: 'sv', version: 2, parameters: [param] },
      result ? [result] : [],
    );
    expect(out.rows[0]?.verdict).toBe(verdict);
    if (rule) expect(out.rows[0]?.rule).toBe(rule);
  });

  it(`covers at least 25 cases (${String(CASES.length)})`, () => {
    expect(CASES.length).toBeGreaterThanOrEqual(25);
  });
});

describe('overall', () => {
  const two = (a: EvalParameter, b: EvalParameter) => [
    { ...a, id: 'a', code: 'A' },
    { ...b, id: 'b', code: 'B' },
  ];
  const run = (params: EvalParameter[], results: EvalResult[]) =>
    evaluate({ specVersionId: 'sv', version: 1, parameters: params }, results).overall;

  it('all conforming (+ reported, + optional not tested) → PASS', () => {
    const params = [...two(MAX10, REPORT), { ...MIN2, id: 'c', requirement: 'OPTIONAL' as const }];
    expect(
      run(params, [
        R({ parameterId: 'a', valueNum: '1' }),
        R({ parameterId: 'b', valueText: 'ok' }),
      ]),
    ).toBe('PASS');
  });
  it('any NON_CONFORMING → FAIL, even with MISSING or INCONCLUSIVE rows', () => {
    expect(run(two(MAX10, MIN2), [R({ parameterId: 'a', valueNum: '11' })])).toBe('FAIL');
    expect(
      run(two(MAX10, MIN2), [
        R({ parameterId: 'a', valueNum: '11' }),
        R({ parameterId: 'b', valueNum: '3', unit: '%' }),
      ]),
    ).toBe('FAIL');
  });
  it('MISSING or INCONCLUSIVE without failures → INCOMPLETE', () => {
    expect(run(two(MAX10, MIN2), [R({ parameterId: 'a', valueNum: '1' })])).toBe('INCOMPLETE');
    expect(
      run(two(MAX10, MIN2), [
        R({ parameterId: 'a', valueNum: '1' }),
        R({ parameterId: 'b', valueNum: '3', method: 'x' }),
      ]),
    ).toBe('INCOMPLETE');
  });
  it('rows follow display order and carry the spec version id; results for other parameters are ignored', () => {
    const out = evaluate(
      {
        specVersionId: 'sv-9',
        version: 3,
        parameters: [
          { ...MIN2, id: 'b', code: 'B', displayOrder: 2 },
          { ...MAX10, id: 'a', code: 'A', displayOrder: 1 },
        ],
      },
      [
        R({ parameterId: 'a', valueNum: '1' }),
        R({ parameterId: 'b', valueNum: '2' }),
        R({ parameterId: 'zzz', valueNum: '999' }),
      ],
    );
    expect(out.specVersionId).toBe('sv-9');
    expect(out.rows.map((r) => [r.code, r.rule])).toEqual([
      ['A', 'MAX ≤ 10 · v3'],
      ['B', 'MIN ≥ 2 · v3'],
    ]);
  });
  it('rule strings for each limit type', () => {
    expect(ruleText(MAX10, 2)).toBe('MAX ≤ 10 · v2');
    expect(ruleText(MIN2, 2)).toBe('MIN ≥ 2 · v2');
    expect(ruleText(RANGE, 2)).toBe('RANGE 5–8 · v2');
    expect(ruleText(REPORT, 2)).toBe('REPORT_ONLY · v2');
  });
});
