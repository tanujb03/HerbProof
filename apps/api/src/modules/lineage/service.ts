// Lineage helpers shared by QA (P45) and the lineage queries (P46).
import { lineageUpstream } from '../../generated/prisma/sql/lineageUpstream.js';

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
  const [lots, submits] = await Promise.all([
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
