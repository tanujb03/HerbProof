// Passport slugs (P47): 10 characters of Crockford base32 (no I, L, O, U) from crypto-random bytes.
import { randomBytes } from 'node:crypto';

const ALPHABET = '0123456789abcdefghjkmnpqrstvwxyz';

export function newSlug(): string {
  const bytes = randomBytes(7); // 56 random bits; 50 are used
  let bits = 0n;
  for (const b of bytes) bits = (bits << 8n) | BigInt(b);
  let out = '';
  for (let i = 0; i < 10; i++) {
    out += ALPHABET.charAt(Number(bits & 31n));
    bits >>= 5n;
  }
  return out;
}

/** Crockford decoding is forgiving: case-insensitive, and i/l → 1, o → 0. null if not a slug. */
export function normalizeSlug(raw: string): string | null {
  const s = raw.trim().toLowerCase().replace(/[il]/g, '1').replace(/o/g, '0');
  return /^[0-9a-hjkmnp-tv-z]{10}$/.test(s) ? s : null;
}
