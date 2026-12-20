// Quantity formatters (P54): integer grams in, kg text out. Western digits; never floats.
import { gramsToKgString } from '@herbproof/shared';

const toBig = (g: bigint | string | number): bigint => (typeof g === 'bigint' ? g : BigInt(g));

/** `120000` / `"120000"` grams → `120.000 kg` */
export function formatKg(grams: bigint | string | number): string {
  return `${gramsToKgString(toBig(grams))} kg`;
}

/** Indian digit grouping for whole numbers (1,20,000), bigint-safe. */
const IN = new Intl.NumberFormat('en-IN', { numberingSystem: 'latn' });
export function formatGrams(grams: bigint | string | number): string {
  return `${IN.format(toBig(grams))} g`;
}
