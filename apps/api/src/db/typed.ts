// Thin wrappers over generated TypedSQL queries (SDD §8 db/typed.ts).
import { markLocksAcquired } from '../core/metrics/lockTiming.js';
import { lockLotsForUpdate as lockLotsSql } from '../generated/prisma/sql/lockLotsForUpdate.js';

import type { Tx } from './tx.js';

export type LockedLot = lockLotsSql.Result;

/**
 * R1: lock the given lots FOR UPDATE in id order (deadlock-safe) for the rest of the transaction.
 * Returns the locked rows (missing ids are simply absent).
 */
export async function lockLotsForUpdate(tx: Tx, ids: readonly string[]): Promise<LockedLot[]> {
  const unique = [...new Set(ids)].sort();
  const rows = await tx.$queryRawTyped(lockLotsSql(unique));
  markLocksAcquired(tx);
  return rows;
}
