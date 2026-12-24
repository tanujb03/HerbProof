'use client';

// Operations (SDD §12.4): merge, split, process. Every ledger change refreshes lots, lineage, My Work.
import { useCommand, type Invalidation } from '@/lib/api/hooks';

import type { CommandName } from '@/lib/api/registry';

const ledger = [
  'lot.list',
  'lot.summary',
  'lot.get',
  'lot.records',
  'lot.history',
  'lineage.trace',
  'mywork.queue',
] as const;

export const operationInvalidations = {
  'operation.merge': ledger,
  'operation.split': ledger,
  'operation.process': ledger,
} as const satisfies Partial<Record<CommandName, Invalidation>>;

export const useOperation = <N extends keyof typeof operationInvalidations>(name: N) =>
  useCommand(name, operationInvalidations[name]);
