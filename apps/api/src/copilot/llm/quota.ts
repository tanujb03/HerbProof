// Copilot quota (SDD §15.10, P74). Free-tier limits are per project, so three fences:
// - per user per day: 60 turns in a real org, 25 in the sandbox (copilot_usage.requests);
// - per IP: a burst of 30 turns a minute (in memory; one API instance on the free plan);
// - global per day: COPILOT_GLOBAL_DAILY_CAP model calls across everyone (sum of llm_calls), about
//   80 % of the provider's requests-per-day (cap 400 of RPD 500, ADR-0006).
// Days are UTC; past a limit → E_COPILOT_QUOTA with `resetAt` = the next 00:00 UTC (05:30 IST).

import { env } from '../../config/env.js';
import { AppError } from '../../core/errors/AppError.js';
import { prisma } from '../../db/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';

import type { Db } from '../../core/command/types.js';

export const QUOTA = { realPerDay: 60, sandboxPerDay: 25, ipPerMinute: 30 } as const;

/** The next 00:00 UTC after `now`. */
export function resetAt(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
}
const day = (now: Date) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

export type QuotaScope = 'user' | 'burst' | 'global';
function exceeded(scope: QuotaScope, now: Date, retryAt?: Date): AppError {
  const at = retryAt ?? resetAt(now);
  return new AppError('E_COPILOT_QUOTA', {
    message:
      scope === 'burst'
        ? 'Too many Copilot requests in a minute. Try again shortly.'
        : 'The Copilot is resting for today. Every action is still available in the app.',
    details: { scope, resetAt: at.toISOString() },
  });
}

// Per-IP burst: timestamps of the last minute's turns.
const burst = new Map<string, number[]>();
export function checkBurst(ip: string, now: Date = new Date()): void {
  const t = now.getTime();
  const recent = (burst.get(ip) ?? []).filter((x) => t - x < 60_000);
  if (recent.length >= QUOTA.ipPerMinute) {
    burst.set(ip, recent);
    throw exceeded('burst', now, new Date((recent[0] ?? t) + 60_000));
  }
  recent.push(t);
  burst.set(ip, recent);
  if (burst.size > 10_000) burst.clear(); // bounded memory under abuse
}
export const resetBurst = (): void => {
  burst.clear();
};

async function globalCalls(db: Db, now: Date): Promise<number> {
  const rows = await db.$queryRaw<{ n: bigint }[]>(
    Prisma.sql`SELECT COALESCE(SUM(llm_calls), 0)::bigint AS n FROM copilot_usage WHERE day = ${day(now)}::date`,
  );
  return Number(rows[0]?.n ?? 0n);
}

/**
 * A new Copilot turn: checks the IP burst, the global cap and this user's daily allowance, then
 * counts the turn. Throws E_COPILOT_QUOTA (nothing is counted when the turn is refused).
 */
export async function startTurn(
  user: { id: string; isSandbox: boolean },
  ip: string,
  db: Db = prisma,
  now: Date = new Date(),
): Promise<{ used: number; limit: number }> {
  checkBurst(ip, now);
  if ((await globalCalls(db, now)) >= env.COPILOT_GLOBAL_DAILY_CAP) throw exceeded('global', now);
  const limit = user.isSandbox ? QUOTA.sandboxPerDay : QUOTA.realPerDay;
  // Count atomically; a turn past the limit is taken back and refused.
  const rows = await db.$queryRaw<{ requests: number }[]>(Prisma.sql`
    INSERT INTO copilot_usage (user_id, day, requests) VALUES (${user.id}::uuid, ${day(now)}::date, 1)
    ON CONFLICT (user_id, day) DO UPDATE SET requests = copilot_usage.requests + 1
    RETURNING requests`);
  const used = rows[0]?.requests ?? 1;
  if (used > limit) {
    await db.$executeRaw(Prisma.sql`
      UPDATE copilot_usage SET requests = requests - 1 WHERE user_id = ${user.id}::uuid AND day = ${day(now)}::date`);
    throw exceeded('user', now);
  }
  return { used, limit };
}

/**
 * Before each model call: refuse once the global cap is reached, else count the call (and, after
 * it, its tokens). Several calls make one turn; the provider meters calls, so the cap counts them.
 */
export async function countModelCall(
  userId: string,
  tokens: { in?: number; out?: number } = {},
  db: Db = prisma,
  now: Date = new Date(),
): Promise<void> {
  if ((await globalCalls(db, now)) >= env.COPILOT_GLOBAL_DAILY_CAP) throw exceeded('global', now);
  await db.$executeRaw(Prisma.sql`
    INSERT INTO copilot_usage (user_id, day, llm_calls, tokens_in, tokens_out)
    VALUES (${userId}::uuid, ${day(now)}::date, 1, ${tokens.in ?? 0}, ${tokens.out ?? 0})
    ON CONFLICT (user_id, day) DO UPDATE SET
      llm_calls = copilot_usage.llm_calls + 1,
      tokens_in = copilot_usage.tokens_in + EXCLUDED.tokens_in,
      tokens_out = copilot_usage.tokens_out + EXCLUDED.tokens_out`);
}
