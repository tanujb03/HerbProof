// Human codes: LOT-2026-000123 (SDD §9.1). The counter row is locked by the upsert itself,
// so concurrent transactions get distinct values (the second waits for the first to commit).
import type { Tx } from '../../db/tx.js';

const YEAR_IN_INDIA = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
});

export function currentYear(now = new Date()): number {
  return Number(YEAR_IN_INDIA.format(now));
}

export function formatCode(prefix: string, year: number, value: number): string {
  return `${prefix}-${String(year)}-${String(value).padStart(6, '0')}`;
}

export async function nextCode(tx: Tx, prefix: string, now = new Date()): Promise<string> {
  if (!/^[A-Z]{2,5}$/.test(prefix)) throw new Error(`Invalid code prefix "${prefix}"`);
  const year = currentYear(now);
  const rows = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO "code_counter" ("prefix", "year", "value") VALUES (${prefix}, ${year}, 1)
    ON CONFLICT ("prefix", "year") DO UPDATE SET "value" = "code_counter"."value" + 1
    RETURNING "value"`;
  const value = rows[0]?.value;
  if (value === undefined) throw new Error('code_counter upsert returned no row');
  return formatCode(prefix, year, value);
}
