'use client';

// Organisation, members, invites, partners (SDD §8).
import { useApiQuery, useCommand, type Invalidation } from '@/lib/api/hooks';

import type { CommandName } from '@/lib/api/registry';

const people = ['me', 'org.members', 'mywork.queue'] as const;
const partners = ['partner.list', 'mywork.queue'] as const;

export const orgInvalidations = {
  'org.create': ['me'],
  'org.update': ['me'],
  'member.invite': people,
  'member.updateRoles': people,
  'member.suspend': people,
  'invite.accept': ['me', 'mywork.queue'],
  'partner.request': partners,
  'partner.respond': partners,
  'partner.revoke': partners,
} as const satisfies Partial<Record<CommandName, Invalidation>>;

export const useMe = () => useApiQuery('me', {}, { staleTime: 60_000 });
export const useMembers = () => useApiQuery('org.members', {});
export const usePartners = () => useApiQuery('partner.list', {});
export const useStorage = () => useApiQuery('storage.usage', {});
export const useOrgCommand = <N extends keyof typeof orgInvalidations>(name: N) =>
  useCommand(name, orgInvalidations[name]);
