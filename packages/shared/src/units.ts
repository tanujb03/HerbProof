/**
 * Quantity conversions (SDD §6.2.6: integer grams end to end, never floats).
 * Parsing is done on the decimal string, so no binary floating point is involved.
 */

const GRAMS_PER_KG = 1000n;

/**
 * Parse a non-negative decimal into an integer scaled by 10^maxFractionDigits.
 * Accepts only plain digits with an optional fraction ("120", "120.5", "0.001").
 * Rejects signs, exponents, whitespace-only, and too many fraction digits.
 */
function parseScaled(value: string | number, maxFractionDigits: number, unit: string): bigint {
  if (typeof value === 'number' && !Number.isFinite(value)) {
    throw new RangeError(`Invalid ${unit} quantity: ${String(value)}`);
  }
  const text = String(value).trim();
  if (text.startsWith('-')) {
    throw new RangeError(`${unit} quantity must not be negative: ${text}`);
  }
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) {
    throw new RangeError(`Invalid ${unit} quantity: ${JSON.stringify(text)}`);
  }
  const whole = match[1] ?? '0';
  const fraction = match[2] ?? '';
  if (fraction.length > maxFractionDigits) {
    throw new RangeError(`${unit} quantity allows at most ${maxFractionDigits} decimals: ${text}`);
  }
  return (
    BigInt(whole) * 10n ** BigInt(maxFractionDigits) +
    BigInt(fraction.padEnd(maxFractionDigits, '0') || '0')
  );
}

/** "120.5" kg → 120500n grams. At most 3 decimals (1 g resolution): kg × 10^3 = grams. */
export function kgToGrams(kg: string | number): bigint {
  return parseScaled(kg, 3, 'kg');
}

/** 120000n → "120.000". Always exactly 3 decimals. */
export function gramsToKgString(g: bigint): string {
  const sign = g < 0n ? '-' : '';
  const abs = g < 0n ? -g : g;
  const whole = abs / GRAMS_PER_KG;
  const fraction = (abs % GRAMS_PER_KG).toString().padStart(3, '0');
  return `${sign}${whole.toString()}.${fraction}`;
}

/** "1.5" quintal → 150000n grams (1 quintal = 100 kg). At most 5 decimals: q × 10^5 = grams. */
export function quintalToGrams(q: string | number): bigint {
  return parseScaled(q, 5, 'quintal');
}
