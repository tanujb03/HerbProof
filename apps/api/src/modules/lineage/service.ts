// Lineage helpers shared by QA (P45) and the lineage queries (P46).
import { inOrder } from '../../db/inOrder.js';
import { lineageDownstream } from '../../generated/prisma/sql/lineageDownstream.js';
import { lineageUpstream } from '../../generated/prisma/sql/lineageUpstream.js';
import { recallImpact } from '../../generated/prisma/sql/recallImpact.js';

import { cachedImpact, storeImpact } from './cache.js';
import { ONE, downstreamSharesFrom } from './shares.js';

import type { Db } from '../../core/command/types.js';
import type { Tx } from '../../db/tx.js';
import type { Edge } from './shares.js';

export const MAX_DEPTH = 50;

/** All edges above `lotId` (its ancestors), at most `depth` levels. */
export async function upstreamEdges(
  db: Db | Tx,
  lotId: string,
  depth = MAX_DEPTH,
): Promise<Edge[]> {
  const rows = await db.$queryRawTyped(lineageUpstream(lotId, Math.min(depth, MAX_DEPTH)));
  return rows.flatMap((r) =>
    r.lot_id && r.child_lot_id && r.qty_g !== null
      ? [{ parent: r.lot_id, child: r.child_lot_id, qtyG: r.qty_g }]
      : [],
  );
}

/**
 * R13: the users who created (declared) or submitted the lot or any lot it came from. Submission is
 * read from the audit trail (lot.submit events), since the lot row keeps only who declared it.
 * Operations that derive lots (merge/split/process) make their performer the declarer, so a
 * processor can't approve their own output either.
 */
export async function creatorsOf(db: Db | Tx, lotId: string): Promise<Set<string>> {
  const edges = await upstreamEdges(db, lotId);
  const ids = [...new Set([lotId, ...edges.map((e) => e.parent)])];
  // Child lots of a QA disposition are "declared" by the QA decider; that is a QA act, not
  // production, so it doesn't make them a creator (their production ancestors still count).
  const disposed = new Set(
    (
      await db.operationOutput.findMany({
        where: { lotId: { in: ids }, operation: { type: 'DISPOSE' } },
        select: { lotId: true },
      })
    ).map((o) => o.lotId),
  );
  const [lots, submits] = await inOrder([
    db.lot.findMany({
      where: { id: { in: ids.filter((id) => !disposed.has(id)) } },
      select: { declaredBy: true },
    }),
    db.auditEvent.findMany({
      where: { command: 'lot.submit', entityType: 'LOT', entityId: { in: ids } },
      select: { actorUserId: true },
    }),
  ]);
  return new Set([
    ...lots.map((l) => l.declaredBy),
    ...submits.flatMap((s) => (s.actorUserId ? [s.actorUserId] : [])),
  ]);
}

/** All edges below `lotId` (its descendants), at most `depth` levels. */
export async function downstreamEdges(
  db: Db | Tx,
  lotId: string,
  depth = MAX_DEPTH,
): Promise<Edge[]> {
  const rows = await db.$queryRawTyped(lineageDownstream(lotId, Math.min(depth, MAX_DEPTH)));
  return rows.flatMap((r) =>
    r.parent_lot_id && r.lot_id && r.qty_g !== null
      ? [{ parent: r.parent_lot_id, child: r.lot_id, qtyG: r.qty_g }]
      : [],
  );
}

/** Grams flowing into each of `childIds` from all of its parents. */
export async function inflowOf(
  db: Db | Tx,
  childIds: readonly string[],
): Promise<Map<string, bigint>> {
  if (childIds.length === 0) return new Map();
  const sums = await db.lineageEdge.groupBy({
    by: ['childLotId'],
    where: { childLotId: { in: [...childIds] } },
    _sum: { qtyG: true },
  });
  return new Map(sums.map((s) => [s.childLotId, s._sum.qtyG ?? 0n]));
}

/** Recall impact rows (root ∪ ancestors ∪ their descendants), cached 60 s unless `fresh`. */
export async function impactRows(db: Db | Tx, rootLotId: string, fresh = false) {
  const hit = fresh ? undefined : cachedImpact(rootLotId);
  if (hit) return hit;
  const rows = await db.$queryRawTyped(recallImpact(rootLotId));
  storeImpact(rootLotId, rows);
  return rows;
}

/**
 * Lots whose tests describe this lot: itself, then up through single-parent SPLIT/DISPOSE edges
 * (a portion of the same material). A merge or process makes new material: its inputs' tests stop.
 */
export async function testedChain(db: Db | Tx, lotId: string): Promise<string[]> {
  const chain = [lotId];
  for (let id = lotId; chain.length < 50;) {
    const parents = await db.lineageEdge.findMany({
      where: { childLotId: id },
      select: { parentLotId: true, operation: { select: { type: true } } },
    });
    const only = parents.length === 1 ? parents[0] : undefined;
    if (!only || (only.operation.type !== 'SPLIT' && only.operation.type !== 'DISPOSE')) break;
    id = only.parentLotId;
    chain.push(id);
  }
  return chain;
}

/**
 * For every lot in `rootLotId`'s recall impact set: the share of it that came from the root's source
 * lots (its furthest ancestors, or the root itself when it has none), fixed point (ONE = 100 %).
 * Two queries whatever the graph's size: the edges inside the impact set and their children's total
 * inflow; then one propagation seeded at every source (the lots with no parent in the set).
 */
export async function sourceShares(db: Db | Tx, rootLotId: string): Promise<Map<string, bigint>> {
  const ids = (await impactRows(db, rootLotId)).map((r) => r.id);
  const inSet = await db.lineageEdge.findMany({
    where: { parentLotId: { in: ids }, childLotId: { in: ids } },
    select: { parentLotId: true, childLotId: true, qtyG: true },
  });
  const edges = inSet.map((e) => ({ parent: e.parentLotId, child: e.childLotId, qtyG: e.qtyG }));
  const hasParent = new Set(edges.map((e) => e.child));
  const sources = ids.filter((id) => !hasParent.has(id));
  const shares = downstreamSharesFrom(sources, edges, await inflowOf(db, [...hasParent]));
  for (const [id, v] of shares) if (v > ONE) shares.set(id, ONE);
  return shares;
}
