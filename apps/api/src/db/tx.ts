// Transaction helper with retry on serialization failures and deadlocks (SDD §6.3, R1).
import { prisma } from './prisma.js';

import type { Prisma } from '../generated/prisma/client.js';

export type Tx = Prisma.TransactionClient;
export type IsolationLevel = Prisma.TransactionIsolationLevel;

export interface WithTxOptions {
  isolationLevel?: IsolationLevel;
  retries?: number;
}

/**
 * Prisma's defaults (2 s to obtain a connection, 5 s to finish) are too tight for a pool of 5
 * under bursts (e.g. 10 concurrent submits waiting on the code counter) and for Render's free CPU.
 */
const TX_MAX_WAIT_MS = 10_000;
const TX_TIMEOUT_MS = 15_000;

/** Postgres SQLSTATEs that are safe to retry from the start of the transaction. */
const RETRYABLE_SQLSTATE = new Set(['40001', '40P01']); // serialization_failure, deadlock_detected
/** Prisma's code for "transaction failed due to a write conflict or a deadlock". */
const PRISMA_WRITE_CONFLICT = 'P2034';

/**
 * With driver adapters the SQLSTATE can sit on the error itself, in `meta`,
 * or deeper in the `cause` chain, so walk all of it.
 */
export function isRetryableTxError(err: unknown): boolean {
  const seen = new Set<unknown>();
  let current: unknown = err;
  while (typeof current === 'object' && current !== null && !seen.has(current)) {
    seen.add(current);
    const e = current as {
      code?: unknown;
      originalCode?: unknown;
      meta?: { code?: unknown; driverAdapterError?: unknown };
      cause?: unknown;
    };
    for (const code of [e.code, e.originalCode, e.meta?.code]) {
      if (code === PRISMA_WRITE_CONFLICT) return true;
      if (typeof code === 'string' && RETRYABLE_SQLSTATE.has(code)) return true;
    }
    current = e.cause ?? e.meta?.driverAdapterError;
  }
  return false;
}

/** 50–200 ms, random, so competing transactions don't retry in lockstep. */
function jitteredBackoffMs(): number {
  return 50 + Math.floor(Math.random() * 151);
}

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Run `fn` in one interactive transaction. On 40001/40P01 the whole function is
 * re-run (up to `retries` extra attempts), so `fn` must not have side effects outside `tx`.
 */
export async function withTx<T>(
  fn: (tx: Tx) => Promise<T>,
  { isolationLevel = 'ReadCommitted', retries = 3 }: WithTxOptions = {},
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(fn, {
        isolationLevel,
        maxWait: TX_MAX_WAIT_MS,
        timeout: TX_TIMEOUT_MS,
      });
    } catch (err) {
      if (attempt >= retries || !isRetryableTxError(err)) throw err;
      await sleep(jitteredBackoffMs());
    }
  }
}
