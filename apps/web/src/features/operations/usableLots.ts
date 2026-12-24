'use client';

// Usable lots for pickers (R1 holder, R6 ACTIVE + not recalled): operations, dispatch, samples.
// `lot.list` has no holder filter, so the rows are narrowed here; the API checks again on submit.
import { useActiveMembership } from '@/components/shell/useActiveMembership';
import { useApiQuery } from '@/lib/api/hooks';

import type { LotView } from '@herbproof/shared';

export function isUsable(l: LotView, orgId: string | null | undefined): boolean {
  return (
    l.status === 'ACTIVE' && l.alert !== 'RECALLED' && l.holderOrg.id === orgId && l.qtyG !== '0'
  );
}

/** Same material and form as `like` (merge rule). */
export const sameKind = (a: LotView, like: LotView) =>
  a.material.id === like.material.id && a.form === like.form;

export function useUsableLots() {
  const { membership, ready } = useActiveMembership();
  const q = useApiQuery('lot.list', { status: ['ACTIVE'], limit: 100 }, { enabled: ready });
  const lots = (q.data?.items ?? []).filter((l) => isUsable(l, membership?.orgId));
  return { lots, isPending: q.isPending, orgId: membership?.orgId ?? null };
}
