// Database numeric → canonical decimal string. Prisma's Decimal#toString switches to exponent
// notation for small values ("1e-8"), which DECIMAL_RE and compareDecimal reject; toFixed() doesn't.
import { normalizeDecimal } from '@herbproof/shared';

export type DecimalLike = { toFixed(): string } | null;

export function decimalToString(v: DecimalLike): string | null {
  return v === null ? null : normalizeDecimal(v.toFixed());
}
