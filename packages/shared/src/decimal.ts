// Exact comparison of decimal strings ("0.5", "-12.25") with integer arithmetic: no floats.
// Used for spec limits (lab values), which are numeric(24,8) in Postgres.
export const DECIMAL_RE = /^-?\d{1,16}(\.\d{1,8})?$/;

function scaled(value: string, digits: number): bigint {
  const negative = value.startsWith('-');
  const [whole = '0', fraction = ''] = (negative ? value.slice(1) : value).split('.');
  const n = BigInt(whole) * 10n ** BigInt(digits) + BigInt(fraction.padEnd(digits, '0') || '0');
  return negative ? -n : n;
}

/** -1, 0 or 1 like a comparator. Both inputs must match DECIMAL_RE. */
export function compareDecimal(a: string, b: string): -1 | 0 | 1 {
  const digits = Math.max(a.split('.')[1]?.length ?? 0, b.split('.')[1]?.length ?? 0);
  const x = scaled(a, digits);
  const y = scaled(b, digits);
  return x < y ? -1 : x > y ? 1 : 0;
}

/** Canonical form: no trailing fraction zeros, no "-0" ("1.500" → "1.5", "-0.0" → "0"). */
export function normalizeDecimal(value: string): string {
  const negative = value.startsWith('-');
  const [whole = '0', fraction = ''] = (negative ? value.slice(1) : value).split('.');
  const w = whole.replace(/^0+(?=\d)/, '');
  const f = fraction.replace(/0+$/, '');
  const body = f ? `${w}.${f}` : w;
  return negative && body !== '0' ? `-${body}` : body;
}
