'use client';

// Lots (SDD §10): queries and commands with their invalidations.
import { useApiQuery, useCommand, type Invalidation } from '@/lib/api/hooks';

import type { CommandName, Queries } from '@/lib/api/registry';

export const lotInvalidations = {
  'lot.createDraft': ['lot.list', 'lot.summary', 'mywork.queue'],
  'lot.updateDraft': ['lot.get', 'lot.records', 'lot.list', 'lot.summary'],
  'lot.discardDraft': ['lot.list', 'lot.summary', 'lot.get', 'lot.records', 'mywork.queue'],
  'lot.submit': [
    'lot.list',
    'lot.summary',
    'lot.get',
    'lot.records',
    'lot.history',
    'mywork.queue',
  ],
  'lot.amend': ['lot.get', 'lot.records', 'lot.history', 'lot.list', 'lot.summary'],
} as const satisfies Partial<Record<CommandName, Invalidation>>;

export const useLotList = (input: Queries['lot.list']['input']) => useApiQuery('lot.list', input);
export const useLot = (input: Queries['lot.get']['input']) => useApiQuery('lot.get', input);
export const useLotHistory = (input: Queries['lot.history']['input']) =>
  useApiQuery('lot.history', input);
export const useLotCommand = <N extends keyof typeof lotInvalidations>(name: N) =>
  useCommand(name, lotInvalidations[name]);
