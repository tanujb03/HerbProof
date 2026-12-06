// Recall-impact cache (P46): 60 s per root lot, dropped after commit by any command that touches
// one of the lots it covers (operations, transfers, QA status changes, flags, recall).
import { afterCommit } from '../../core/command/afterCommit.js';

import type { recallImpact } from '../../generated/prisma/sql/recallImpact.js';

const TTL_MS = 60_000;
type Rows = recallImpact.Result[];
const entries = new Map<string, { at: number; rows: Rows; lots: Set<string> }>();

export function cachedImpact(rootLotId: string, now = Date.now()): Rows | undefined {
  const hit = entries.get(rootLotId);
  if (!hit) return undefined;
  if (now - hit.at > TTL_MS) {
    entries.delete(rootLotId);
    return undefined;
  }
  return hit.rows;
}

export function storeImpact(rootLotId: string, rows: Rows, now = Date.now()): void {
  entries.set(rootLotId, { at: now, rows, lots: new Set(rows.map((r) => r.id)) });
}

export function invalidateNow(lotIds: Iterable<string>): void {
  const ids = new Set(lotIds);
  for (const [root, entry] of entries) {
    if (ids.has(root) || [...ids].some((id) => entry.lots.has(id))) entries.delete(root);
  }
}

/** Call inside a command's transaction; the entries are dropped once it commits. */
export function invalidateLineage(tx: object, lotIds: Iterable<string>): void {
  const ids = [...lotIds];
  afterCommit(tx, () => {
    invalidateNow(ids);
  });
}

export function clearImpactCache(): void {
  entries.clear();
}
