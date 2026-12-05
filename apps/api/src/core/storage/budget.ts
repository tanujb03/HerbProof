// Evidence storage budget (Neon free = 1 GB and blocks ALL writes when full; ADR-0006, SDD §17).
// Counters live in storage_counter and are incremented inside the upload transaction with
// INSERT … ON CONFLICT DO UPDATE … RETURNING, which holds the row lock until commit. Concurrent
// uploads therefore serialise per scope and can't overshoot; a refusal rolls the increment back.

import { env } from '../../config/env.js';
import { AppError } from '../errors/AppError.js';

import type { Tx } from '../../db/tx.js';
import type { Ctx, Db } from '../command/types.js';
import type { StorageUsageDTO } from '@herbproof/shared';

const MB = 1024 * 1024;

export function storageLimits() {
  return {
    totalBytes: env.EVIDENCE_TOTAL_BUDGET_MB * MB,
    orgBytes: env.EVIDENCE_ORG_QUOTA_MB * MB,
    sandboxBytes: env.EVIDENCE_SANDBOX_POOL_MB * MB,
  };
}

export const GLOBAL_SCOPE = 'GLOBAL';
export const SANDBOX_SCOPE = 'SANDBOX';
export const orgScope = (orgId: string) => `ORG:${orgId}`;

/** The quota that applies to an org: its own, or the shared sandbox pool. */
export function poolFor(org: { orgId: string; isSandbox: boolean }) {
  const limits = storageLimits();
  return org.isSandbox
    ? { pool: 'SANDBOX' as const, scope: SANDBOX_SCOPE, limit: limits.sandboxBytes }
    : { pool: 'ORG' as const, scope: orgScope(org.orgId), limit: limits.orgBytes };
}

/** Add `delta` bytes to a counter (creating it) and return the new total, row-locked until commit. */
async function add(tx: Tx, scope: string, delta: bigint): Promise<bigint> {
  const rows = await tx.$queryRaw<{ bytes: bigint }[]>`
    INSERT INTO "storage_counter" ("scope", "bytes") VALUES (${scope}, ${delta})
    ON CONFLICT ("scope") DO UPDATE SET "bytes" = "storage_counter"."bytes" + EXCLUDED."bytes"
    RETURNING "bytes"`;
  const total = rows[0]?.bytes;
  if (total === undefined) throw new Error('storage_counter upsert returned no row');
  return total;
}

/**
 * Reserve space for a new file. Locks GLOBAL first, then the org's pool (always this order, so
 * two uploads can't deadlock). Throws E_STORAGE_FULL / E_ORG_QUOTA; the caller's transaction
 * then rolls back, increments included.
 */
export async function reserveStorage(tx: Tx, ctx: Ctx, sizeBytes: number): Promise<void> {
  const size = BigInt(sizeBytes);
  const limits = storageLimits();

  const globalTotal = await add(tx, GLOBAL_SCOPE, size);
  if (globalTotal > BigInt(limits.totalBytes)) {
    throw new AppError('E_STORAGE_FULL', {
      details: { requestedBytes: sizeBytes, limitBytes: limits.totalBytes },
    });
  }

  const pool = poolFor(ctx);
  const poolTotal = await add(tx, pool.scope, size);
  if (poolTotal > BigInt(pool.limit)) {
    const limitMb = Math.round(pool.limit / MB);
    throw new AppError('E_ORG_QUOTA', {
      message:
        pool.pool === 'SANDBOX'
          ? `The sandbox file storage (${String(limitMb)} MB, shared) is full. Reset the sandbox to clear it.`
          : `Your organisation has used its ${String(limitMb)} MB of file storage. Replace or remove old files to upload more.`,
      details: {
        pool: pool.pool,
        limitMb,
        usedBytes: Number(poolTotal - size),
        requestedBytes: sizeBytes,
      },
    });
  }
}

/** Give space back (sandbox reset, future deletions). Never below zero. */
export async function releaseStorage(
  tx: Tx,
  org: { orgId: string; isSandbox: boolean },
  sizeBytes: number,
): Promise<void> {
  const size = BigInt(sizeBytes);
  for (const scope of [GLOBAL_SCOPE, poolFor(org).scope]) {
    await tx.$executeRaw`
      UPDATE "storage_counter" SET "bytes" = GREATEST(0, "bytes" - ${size}) WHERE "scope" = ${scope}`;
  }
}

export async function storageUsage(db: Db, ctx: Ctx): Promise<StorageUsageDTO> {
  const limits = storageLimits();
  const pool = poolFor(ctx);
  const [counters, own] = await Promise.all([
    db.storageCounter.findMany({ where: { scope: { in: [GLOBAL_SCOPE, pool.scope] } } }),
    db.evidence.aggregate({ where: { orgId: ctx.orgId }, _sum: { sizeBytes: true } }),
  ]);
  const used = (scope: string) => Number(counters.find((c) => c.scope === scope)?.bytes ?? 0n);
  return {
    pool: pool.pool,
    poolUsedBytes: used(pool.scope),
    poolLimitBytes: pool.limit,
    orgFilesBytes: own._sum.sizeBytes ?? 0,
    globalUsedBytes: used(GLOBAL_SCOPE),
    globalLimitBytes: limits.totalBytes,
  };
}
