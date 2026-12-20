'use client';

// The membership the shell works in: the org store's id when it is one of the user's active
// memberships, otherwise the first active one (written back to the store so X-Org-Id follows).
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';

import { useMe } from '@/features/org/hooks';
import { setOrgId, useOrgId } from '@/lib/api/orgStore';

export function useActiveMembership() {
  const me = useMe();
  const orgId = useOrgId();
  const qc = useQueryClient();
  const active = (me.data?.memberships ?? []).filter((m) => m.status === 'ACTIVE');
  const membership = active.find((m) => m.orgId === orgId) ?? active[0] ?? null;

  useEffect(() => {
    if (membership && membership.orgId !== orgId) setOrgId(membership.orgId);
  }, [membership, orgId]);

  const switchOrg = useCallback(
    (next: string) => {
      setOrgId(next);
      // Every number on screen belongs to the old org: refetch all but the user's own profile.
      void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
    },
    [qc],
  );

  return {
    me,
    memberships: active,
    membership,
    ready: membership !== null && membership.orgId === orgId,
    switchOrg,
  };
}
