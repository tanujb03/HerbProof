'use client';

// QA (SDD §13): reviews, decisions, quarantine release/reject (RESERVED: human-only).
import { useApiQuery, useCommand, type Invalidation } from '@/lib/api/hooks';

import type { CommandName, Queries } from '@/lib/api/registry';

const decided = [
  'qa.list',
  'qa.queue',
  'qa.summary',
  'qa.dossier',
  'lot.get',
  'lot.records',
  'lot.list',
  'lot.summary',
  'lot.history',
  'lineage.trace',
  'mywork.queue',
] as const;

export const qaInvalidations = {
  'qa.openReview': ['qa.list', 'qa.queue', 'qa.summary', 'lot.get', 'lot.records', 'mywork.queue'],
  'qa.decide': decided,
  'qa.releaseQuarantine': decided,
  'qa.rejectQuarantine': decided,
} as const satisfies Partial<Record<CommandName, Invalidation>>;

export const useQaReviews = (input: Queries['qa.list']['input']) => useApiQuery('qa.list', input);
export const useDossier = (input: Queries['qa.dossier']['input']) =>
  useApiQuery('qa.dossier', input);
export const useQaCommand = <N extends keyof typeof qaInvalidations>(name: N) =>
  useCommand(name, qaInvalidations[name]);
