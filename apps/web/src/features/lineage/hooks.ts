'use client';

// Lineage, investigations, recall (SDD §12.8–§12.9).
import { useApiQuery, useCommand, type Invalidation } from '@/lib/api/hooks';

import type { CommandName, Queries } from '@/lib/api/registry';

const flags = [
  'lineage.trace',
  'lineage.recallImpact',
  'lot.get',
  'lot.records',
  'lot.list',
  'lot.summary',
  'mywork.queue',
  'notification.list',
] as const;

export const lineageInvalidations = {
  'investigation.raise': flags,
  'investigation.clear': flags,
  'lot.recall': [...flags, 'lot.history'],
} as const satisfies Partial<Record<CommandName, Invalidation>>;

export const useTrace = (input: Queries['lineage.trace']['input']) =>
  useApiQuery('lineage.trace', input);
export const useRecallImpact = (input: Queries['lineage.recallImpact']['input']) =>
  useApiQuery('lineage.recallImpact', input);
export const useLineageCommand = <N extends keyof typeof lineageInvalidations>(name: N) =>
  useCommand(name, lineageInvalidations[name]);
