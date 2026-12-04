// Record-level policies. canSeeLot arrives in P13 (SDD §4.4).
import { AppError } from '../errors/AppError.js';

import type { Ctx } from '../command/types.js';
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

/** SDD §4.4 visibility. Implemented in P13. */
export function canSeeLot(_ctx: Ctx, _lotId: string): Promise<boolean> {
  return Promise.reject(new Error('canSeeLot is implemented in P13'));
}
