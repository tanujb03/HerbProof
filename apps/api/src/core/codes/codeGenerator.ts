// Human codes: LOT-2026-000123 (SDD §9.1), unique per (prefix, year in Asia/Kolkata). The upsert
// locks the counter row, so concurrent callers get distinct values (ADR-0011 for when it's taken).
import { now as clockNow } from '../clock.js';
import { AppError } from '../errors/AppError.js';

import type { Tx } from '../../db/tx.js';
import type { Db } from '../command/types.js';

const YEAR_IN_INDIA = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
});

export function currentYear(now = clockNow()): number {
  return Number(YEAR_IN_INDIA.format(now));
}

export function formatCode(prefix: string, year: number, value: number): string {
  return `${prefix}-${String(year)}-${String(value).padStart(6, '0')}`;
}

/**
 * In-transaction allocation: the counter row stays locked until the caller's transaction ends.
 * Only for short transactions that take no other locks (and for tests). Commands that lock lots
 * declare `codes` instead, so the runner allocates them up front (ADR-0011).
 */
export async function nextCode(tx: Tx, prefix: string, now = clockNow()): Promise<string> {
  assertPrefix(prefix);
  const year = currentYear(now);
  const rows = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO "code_counter" ("prefix", "year", "value") VALUES (${prefix}, ${year}, 1)
    ON CONFLICT ("prefix", "year") DO UPDATE SET "value" = "code_counter"."value" + 1
    RETURNING "value"`;
  const value = rows[0]?.value;
  if (value === undefined) throw new Error('code_counter upsert returned no row');
  return formatCode(prefix, year, value);
}

function assertPrefix(prefix: string): void {
  if (!/^[A-Z]{2,5}$/.test(prefix)) throw new Error(`Invalid code prefix "${prefix}"`);
}

export type CodeRequest = Readonly<Partial<Record<string, number>>>;

/**
 * Allocate codes in their own short transactions (one autocommitted upsert per prefix), BEFORE the
 * command's transaction opens (ADR-0011). The counter row is locked for one statement only, so
 * operations never queue on it while holding lot locks. Codes of a command that later fails or
 * rolls back are never used: numbering may have gaps, but stays unique and per (prefix, year IST).
 */
export async function allocateCodes(
  db: Db,
  request: CodeRequest,
  now = clockNow(),
): Promise<CodeBook> {
  const year = currentYear(now);
  const ranges = new Map<string, { first: number; count: number }>();
  for (const [prefix, count] of Object.entries(request)) {
    if (count === undefined || count === 0) continue;
    assertPrefix(prefix);
    if (!Number.isInteger(count) || count < 0 || count > 1000)
      throw new Error(`Invalid code count ${String(count)}`);
    const rows = await db.$queryRaw<{ value: number }[]>`
      INSERT INTO "code_counter" ("prefix", "year", "value") VALUES (${prefix}, ${year}, ${count})
      ON CONFLICT ("prefix", "year") DO UPDATE SET "value" = "code_counter"."value" + ${count}
      RETURNING "value"`;
    const last = rows[0]?.value;
    if (last === undefined) throw new Error('code_counter upsert returned no row');
    ranges.set(prefix, { first: last - count + 1, count });
  }
  return new CodeBook(year, ranges);
}

/** Codes reserved for one command run. `session()` gives a fresh cursor per transaction attempt. */
export class CodeBook {
  constructor(
    private readonly year: number,
    private readonly ranges: ReadonlyMap<string, { first: number; count: number }>,
  ) {}

  static readonly EMPTY = new CodeBook(0, new Map());

  /**
   * A fresh cursor. `overrides` (seed only: fixed story codes such as AGG-01) are handed out first,
   * per prefix, before the reserved range.
   */
  session(overrides: Readonly<Record<string, readonly string[]>> = {}): CodeCursor {
    const used = new Map<string, number>();
    const fixed = new Map(Object.entries(overrides).map(([k, v]) => [k, [...v]]));
    return {
      take: (prefix: string) => {
        const next = fixed.get(prefix)?.shift();
        if (next !== undefined) return next;
        const range = this.ranges.get(prefix);
        const n = used.get(prefix) ?? 0;
        if (!range || n >= range.count) {
          // A definition took more codes than its `codes` declared: a programming error.
          throw new AppError('E_INTERNAL', {
            message: `No ${prefix} code reserved for this command.`,
          });
        }
        used.set(prefix, n + 1);
        return formatCode(prefix, this.year, range.first + n);
      },
    };
  }
}

export interface CodeCursor {
  take: (prefix: string) => string;
}
