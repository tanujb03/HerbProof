// Results entry helpers (screen 17). Pure functions, so the grid and its tests share them.
import { DECIMAL_RE, type SpecVersionDTO } from '@herbproof/shared';

type Param = SpecVersionDTO['parameters'][number];

export interface RowState {
  text: string;
  method: string;
  notTested: boolean;
  remark: string;
}

export type Parsed =
  | { kind: 'empty' }
  | { kind: 'number'; valueNum: string }
  | { kind: 'loq'; loq: string }
  | { kind: 'text'; valueText: string };

/** What the evaluator reads as "below the LOQ" (`< LOQ` + an `loq` value). */
export const LOQ_TEXT = '< LOQ';

/**
 * A typed result: "" → empty; "12.5" → a number; "<0.2" / "< 0.2" → below the LOQ 0.2
 * (`{ loq: '0.2', value: null }`); anything else → a text result (e.g. "Absent").
 */
export function parseResult(input: string): Parsed {
  const s = input.trim();
  if (s === '') return { kind: 'empty' };
  const loq = /^<\s*(\S+)$/.exec(s);
  if (loq?.[1] && DECIMAL_RE.test(loq[1])) return { kind: 'loq', loq: loq[1] };
  if (DECIMAL_RE.test(s)) return { kind: 'number', valueNum: s };
  return { kind: 'text', valueText: s.slice(0, 200) };
}

/** "MAX ≤ 10.0 ppm", "MIN ≥ 2 %", "RANGE 5–8 %", or null for report-only parameters. */
export function limitLabel(p: Pick<Param, 'limitType' | 'min' | 'max' | 'unit'>): string | null {
  switch (p.limitType) {
    case 'MAX':
      return p.max === null ? null : `MAX ≤ ${p.max} ${p.unit}`;
    case 'MIN':
      return p.min === null ? null : `MIN ≥ ${p.min} ${p.unit}`;
    case 'RANGE':
      return p.min === null || p.max === null ? null : `RANGE ${p.min}–${p.max} ${p.unit}`;
    case 'REPORT_ONLY':
      return null;
  }
}

export const emptyRow = (p: Pick<Param, 'method'>): RowState => ({
  text: '',
  method: p.method,
  notTested: false,
  remark: '',
});

export interface DraftResult {
  parameterId: string;
  unit: string;
  method: string;
  valueNum?: string;
  valueText?: string;
  loq?: string;
  notTested: boolean;
  remark?: string;
}

/** The rows that can be saved: a value, or "not tested" with a reason. Others are left out. */
export function toDraft(params: readonly Param[], rows: Record<string, RowState>): DraftResult[] {
  return params.flatMap((p): DraftResult[] => {
    const r = rows[p.id] ?? emptyRow(p);
    const base = { parameterId: p.id, unit: p.unit, method: r.method.trim() || p.method };
    if (r.notTested) {
      return r.remark.trim() ? [{ ...base, notTested: true, remark: r.remark.trim() }] : [];
    }
    const v = parseResult(r.text);
    switch (v.kind) {
      case 'empty':
        return [];
      case 'number':
        return [{ ...base, notTested: false, valueNum: v.valueNum }];
      case 'loq':
        return [{ ...base, notTested: false, valueText: LOQ_TEXT, loq: v.loq }];
      case 'text':
        return [{ ...base, notTested: false, valueText: v.valueText }];
    }
  });
}

/** A saved result back into the editor's text ("< LOQ" + loq 0.2 → "<0.2"). */
export function rowFromResult(r: {
  valueNum: string | null;
  valueText: string | null;
  loq: string | null;
  method: string;
  notTested: boolean;
  remark: string | null;
}): RowState {
  const text =
    r.valueNum ??
    (r.loq !== null && r.valueText !== null && /^<\s*LOQ$/i.test(r.valueText)
      ? `<${r.loq}`
      : (r.valueText ?? ''));
  return { text, method: r.method, notTested: r.notTested, remark: r.remark ?? '' };
}

/**
 * Required parameters that will evaluate as MISSING (R9, same rule as the API's evaluator): no
 * value, or marked "not tested" — a required parameter that was not tested is still missing.
 */
export function missingRequired(params: readonly Param[], rows: Record<string, RowState>): Param[] {
  const withValue = new Set(
    toDraft(params, rows)
      .filter((d) => !d.notTested)
      .map((d) => d.parameterId),
  );
  return params.filter((p) => p.requirement === 'REQUIRED' && !withValue.has(p.id));
}
