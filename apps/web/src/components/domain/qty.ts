// Quantity text → grams for the web (P52). Parsing is the shared, string-based kgToGrams /
// quintalToGrams (no floats); this only classifies the failure into a message key.
import { gramsToKgString, kgToGrams, quintalToGrams } from '@herbproof/shared';

export type QtyUnit = 'kg' | 'q';
export type QtyError = 'tooManyDecimals' | 'negative' | 'invalid';

export const MAX_DECIMALS: Record<QtyUnit, number> = { kg: 3, q: 5 };

export function parseQty(
  text: string,
  unit: QtyUnit,
): { grams: bigint | null; error: QtyError | null } {
  const s = text.trim();
  if (s === '') return { grams: null, error: null };
  if (s.startsWith('-')) return { grams: null, error: 'negative' };
  const m = /^\d+(?:\.(\d+))?$/.exec(s);
  if (!m) return { grams: null, error: 'invalid' };
  if ((m[1]?.length ?? 0) > MAX_DECIMALS[unit]) return { grams: null, error: 'tooManyDecimals' };
  return { grams: unit === 'kg' ? kgToGrams(s) : quintalToGrams(s), error: null };
}

/** Indian digit grouping (1,20,000) for gram helpers; bigint-safe. */
const IN = new Intl.NumberFormat('en-IN');
export const formatGramsIN = (g: bigint): string => IN.format(g);

/** "179.500" — always three decimals, sign kept. */
export const kgText = (g: bigint): string => gramsToKgString(g);
