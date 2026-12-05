// Spec evaluator (SDD §12.6, R9): pure. Judges results against the PINNED spec version only.
//
// Per parameter, in this order:
//   1. no result, or not_tested        → MISSING if REQUIRED, else NOT_TESTED
//   2. unit or method ≠ the parameter's → INCONCLUSIVE (no conversions)
//   3. REPORT_ONLY                     → REPORTED
//   4. reported as "< LOQ"             → compare the LOQ against the limit (see belowLoq)
//   5. numeric value vs MAX/MIN/RANGE  → CONFORMING / NON_CONFORMING (limits inclusive)
// Overall: any NON_CONFORMING → FAIL; else any MISSING/INCONCLUSIVE → INCOMPLETE; else PASS.
// All numbers are exact decimal strings compared with integer arithmetic (no floats).
import { compareDecimal, DECIMAL_RE, normalizeDecimal } from '@herbproof/shared';

export type Verdict =
  'CONFORMING' | 'NON_CONFORMING' | 'MISSING' | 'NOT_TESTED' | 'INCONCLUSIVE' | 'REPORTED';
export type Overall = 'PASS' | 'FAIL' | 'INCOMPLETE';

export interface EvalParameter {
  id: string;
  code: string;
  name: string;
  unit: string;
  method: string;
  limitType: 'MAX' | 'MIN' | 'RANGE' | 'REPORT_ONLY';
  min: string | null;
  max: string | null;
  requirement: 'REQUIRED' | 'OPTIONAL';
  displayOrder?: number;
}

export interface EvalResult {
  parameterId: string;
  valueNum: string | null;
  valueText: string | null;
  unit: string;
  method: string;
  lod: string | null;
  loq: string | null;
  notTested: boolean;
}

export interface EvalRow {
  code: string;
  name: string;
  verdict: Verdict;
  value: string | null;
  unit: string | null;
  limit: string | null;
  rule: string;
  note: string | null;
}

export interface Evaluation {
  overall: Overall;
  specVersionId: string;
  rows: EvalRow[];
}

const LOQ_TEXT = /^<\s*LOQ$/i;
const same = (a: string, b: string) =>
  a.trim().replace(/\s+/g, ' ').toLowerCase() === b.trim().replace(/\s+/g, ' ').toLowerCase();
const isDecimal = (v: string | null): v is string => v !== null && DECIMAL_RE.test(v);
const n = (v: string) => normalizeDecimal(v);

function limitText(p: EvalParameter): string | null {
  switch (p.limitType) {
    case 'MAX':
      return p.max === null ? null : `≤ ${n(p.max)}`;
    case 'MIN':
      return p.min === null ? null : `≥ ${n(p.min)}`;
    case 'RANGE':
      return p.min === null || p.max === null ? null : `${n(p.min)}–${n(p.max)}`;
    case 'REPORT_ONLY':
      return null;
  }
}

/** The rule string (P42 format): `MAX ≤ 10 · v2`, `MIN ≥ 2 · v2`, `RANGE 5–8 · v2`, `REPORT_ONLY · v2`. */
export function ruleText(p: EvalParameter, version: number): string {
  const v = `v${String(version)}`;
  return p.limitType === 'REPORT_ONLY'
    ? `REPORT_ONLY · ${v}`
    : `${p.limitType} ${limitText(p) ?? '(no limit)'} · ${v}`;
}

/** Numeric check of a value against MAX/MIN/RANGE (limits are inclusive). null = limit missing. */
function within(p: EvalParameter, value: string): boolean | null {
  const le = (a: string, b: string) => compareDecimal(a, b) <= 0;
  switch (p.limitType) {
    case 'MAX':
      return isDecimal(p.max) ? le(value, p.max) : null;
    case 'MIN':
      return isDecimal(p.min) ? le(p.min, value) : null;
    case 'RANGE':
      return isDecimal(p.min) && isDecimal(p.max) ? le(p.min, value) && le(value, p.max) : null;
    case 'REPORT_ONLY':
      return null;
  }
}

/**
 * "< LOQ": the true value is somewhere below the LOQ.
 *  MAX:   LOQ ≤ max → CONFORMING (with a note), else INCONCLUSIVE   (SDD §12.6)
 *  MIN:   LOQ ≤ min → NON_CONFORMING (certainly below the minimum), else INCONCLUSIVE
 *  RANGE: LOQ ≤ min → NON_CONFORMING; else INCONCLUSIVE (it might be in range or below it)
 */
function belowLoq(
  p: EvalParameter,
  loq: string | null,
  version: number,
): Pick<EvalRow, 'verdict' | 'rule' | 'note'> {
  const v = `v${String(version)}`;
  if (!isDecimal(loq)) {
    return {
      verdict: 'INCONCLUSIVE',
      rule: ruleText(p, version),
      note: '< LOQ reported without an LOQ',
    };
  }
  const q = n(loq);
  if (p.limitType === 'MAX' && isDecimal(p.max)) {
    return compareDecimal(loq, p.max) <= 0
      ? {
          verdict: 'CONFORMING',
          rule: `LOQ ${q} ≤ max · ${v}`,
          note: `< LOQ (${q}); the LOQ is within the limit`,
        }
      : {
          verdict: 'INCONCLUSIVE',
          rule: `LOQ ${q} > max · ${v}`,
          note: `< LOQ (${q}); the LOQ is above the limit`,
        };
  }
  if ((p.limitType === 'MIN' || p.limitType === 'RANGE') && isDecimal(p.min)) {
    return compareDecimal(loq, p.min) <= 0
      ? {
          verdict: 'NON_CONFORMING',
          rule: `LOQ ${q} ≤ min · ${v}`,
          note: `< LOQ (${q}); certainly below the minimum`,
        }
      : {
          verdict: 'INCONCLUSIVE',
          rule: `LOQ ${q} > min · ${v}`,
          note: `< LOQ (${q}); may or may not meet the minimum`,
        };
  }
  return {
    verdict: 'INCONCLUSIVE',
    rule: ruleText(p, version),
    note: '< LOQ against a parameter without a limit',
  };
}

function evaluateOne(p: EvalParameter, r: EvalResult | undefined, version: number): EvalRow {
  const base = {
    code: p.code,
    name: p.name,
    limit: limitText(p),
    rule: ruleText(p, version),
    note: null,
  };
  if (!r || r.notTested) {
    return {
      ...base,
      verdict: p.requirement === 'REQUIRED' ? 'MISSING' : 'NOT_TESTED',
      value: null,
      unit: r?.unit ?? null,
    };
  }
  const value = r.valueNum !== null ? n(r.valueNum) : r.valueText;
  const row = { ...base, value, unit: r.unit };
  if (!same(r.unit, p.unit) || !same(r.method, p.method)) {
    const what = !same(r.unit, p.unit)
      ? `unit ${r.unit} ≠ ${p.unit}`
      : `method ${r.method} ≠ ${p.method}`;
    return { ...row, verdict: 'INCONCLUSIVE', note: `${what} (no conversions)` };
  }
  if (p.limitType === 'REPORT_ONLY') return { ...row, verdict: 'REPORTED' };
  if (r.valueNum === null && r.valueText !== null && LOQ_TEXT.test(r.valueText.trim())) {
    return { ...row, ...belowLoq(p, r.loq, version) };
  }
  if (!isDecimal(r.valueNum)) {
    return { ...row, verdict: 'INCONCLUSIVE', note: 'A numeric value is needed for this limit' };
  }
  const ok = within(p, r.valueNum);
  if (ok === null)
    return { ...row, verdict: 'INCONCLUSIVE', note: 'The spec has no limit for this parameter' };
  return { ...row, verdict: ok ? 'CONFORMING' : 'NON_CONFORMING' };
}

export function evaluate(
  spec: { specVersionId: string; version: number; parameters: readonly EvalParameter[] },
  results: readonly EvalResult[],
): Evaluation {
  const byParam = new Map(results.map((r) => [r.parameterId, r]));
  const params = [...spec.parameters].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  const rows = params.map((p) => evaluateOne(p, byParam.get(p.id), spec.version));
  const has = (v: Verdict) => rows.some((r) => r.verdict === v);
  const overall: Overall = has('NON_CONFORMING')
    ? 'FAIL'
    : has('MISSING') || has('INCONCLUSIVE')
      ? 'INCOMPLETE'
      : 'PASS';
  return { overall, specVersionId: spec.specVersionId, rows };
}
