// R8: same key + same body → the stored response; same key + different body → E_IDEMPOTENCY_MISMATCH.
import { prisma } from '../../db/prisma.js';
import { canonicalJson, sha256Hex } from '../canonical.js';
import { AppError } from '../errors/AppError.js';
import { logger } from '../logger.js';

import type { Tx } from '../../db/tx.js';

const RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
const SWEEP_EVERY_MS = 24 * 60 * 60 * 1000;

export function requestHash(command: string, input: unknown): string {
  return sha256Hex(canonicalJson({ command, input }));
}

/** The stored response for (user, key), or null. Throws on a body mismatch. */
export async function findReplay(userId: string, key: string, hash: string): Promise<unknown> {
  const row = await prisma.idempotencyKey.findUnique({
    where: { userId_key: { userId, key } },
    select: { requestHash: true, response: true },
  });
  if (!row) return null;
  if (row.requestHash !== hash) {
    throw new AppError('E_IDEMPOTENCY_MISMATCH', { field: 'Idempotency-Key' });
  }
  return row.response;
}

export async function storeResponse(
  tx: Tx,
  args: { userId: string; key: string; command: string; hash: string; response: unknown },
): Promise<void> {
  await tx.idempotencyKey.create({
    data: {
      userId: args.userId,
      key: args.key,
      command: args.command,
      requestHash: args.hash,
      response: args.response as object,
    },
  });
}

/** Unique violation on (user_id, key): a concurrent request with the same key won the race. */
export function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === 'P2002';
}

export async function sweepExpired(now = new Date()): Promise<number> {
  const { count } = await prisma.idempotencyKey.deleteMany({
    where: { createdAt: { lt: new Date(now.getTime() - RETENTION_MS) } },
  });
  return count;
}

let lastSweepAt = 0;

/** Request-triggered daily sweep (no cron on the free tier). Never blocks or fails a request. */
export function maybeSweep(now = Date.now()): void {
  if (now - lastSweepAt < SWEEP_EVERY_MS) return;
  lastSweepAt = now;
  sweepExpired().then(
    (count) => {
      if (count > 0) logger.info({ count }, 'idempotency keys swept');
    },
    (err: unknown) => {
      logger.warn({ err }, 'idempotency sweep failed');
    },
  );
}
