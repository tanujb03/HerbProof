// Record-level policies (SDD §4.4, R6, R12, R15).
import { AppError } from '../errors/AppError.js';

import type { Tx } from '../../db/tx.js';
import type { Ctx, Db } from '../command/types.js';
import type { LotStatus } from '@herbproof/shared';

interface LotLike {
  holderOrgId: string;
  status: LotStatus;
  recalledAt: Date | null;
}

/** Only the custodian org may act on a lot. */
export function assertHolder(ctx: Ctx, lot: Pick<LotLike, 'holderOrgId'>): void {
  if (lot.holderOrgId !== ctx.orgId) throw new AppError('E_NOT_HOLDER');
}

/**
 * R6: DRAFT/QUARANTINED/REJECTED/DEPLETED/IN_TRANSIT and recalled lots can't be inputs,
 * dispatched or sampled. Only an ACTIVE, non-recalled lot is usable.
 */
export function assertUsable(lot: Pick<LotLike, 'status' | 'recalledAt'>): void {
  if (lot.status !== 'ACTIVE' || lot.recalledAt !== null) {
    throw new AppError('E_LOT_NOT_USABLE', {
      details: { status: lot.status, recalled: lot.recalledAt !== null },
    });
  }
}

/**
 * Can the active org see this lot? SDD §4.4:
 * > "A user sees records of their active organisation."
 * > "A lot becomes visible to another org only through a transfer to that org."
 * > "Investigation flags are the only cross-org write. An org that is part of a lot's lineage
 * >  (it held an ancestor or descendant) may raise an advisory flag on related lots."
 *
 * So an org sees a lot when it is:
 *  1. the holder or the origin org;
 *  2. a party (sender or receiver) to a transfer of this lot, while the two orgs have an
 *     ACTIVE partner link;
 *  3. the raiser of an OPEN investigation flag on this lot (read-only).
 * Lineage summaries for receivers (upstream codes, signed results) are answered by the lineage
 * queries, which start from a lot this function allows.
 */
export async function canSeeLot(db: Db | Tx, ctx: Ctx, lotId: string): Promise<boolean> {
  const org = ctx.orgId;
  const lot = await db.lot.findUnique({
    where: { id: lotId },
    select: { holderOrgId: true, originOrgId: true },
  });
  if (!lot) return false;
  if (lot.holderOrgId === org || lot.originOrgId === org) return true;

  const transfers = await db.transfer.findMany({
    where: { lotId, OR: [{ fromOrgId: org }, { toOrgId: org }] },
    select: { fromOrgId: true, toOrgId: true },
  });
  for (const t of transfers) {
    const [a, b] = t.fromOrgId < t.toOrgId ? [t.fromOrgId, t.toOrgId] : [t.toOrgId, t.fromOrgId];
    const link = await db.partnerLink.findUnique({
      where: { orgAId_orgBId: { orgAId: a, orgBId: b } },
      select: { status: true },
    });
    if (link?.status === 'ACTIVE') return true;
  }

  const flag = await db.investigationFlag.findFirst({
    where: { lotId, raisedByOrgId: org, status: 'OPEN' },
    select: { id: true },
  });
  return flag !== null;
}

/** Order two org ids so the pair is stored once (partner_link CHECK org_a_id < org_b_id). */
export function orderedPair(x: string, y: string): [string, string] {
  return x < y ? [x, y] : [y, x];
}
