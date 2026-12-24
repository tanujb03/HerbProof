'use client';

// Transfers (SDD §12.5): dispatch, cancel, receive.
import { useApiQuery, useCommand, type Invalidation } from '@/lib/api/hooks';

import type { CommandName, Queries } from '@/lib/api/registry';

const custody = [
  'transfer.list',
  'transfer.summary',
  'transfer.get',
  'lot.list',
  'lot.summary',
  'lot.get',
  'lot.records',
  'lot.history',
  'lineage.trace',
  'mywork.queue',
] as const;

export const transferInvalidations = {
  'transfer.dispatch': custody,
  'transfer.cancel': custody,
  'transfer.receive': custody,
} as const satisfies Partial<Record<CommandName, Invalidation>>;

export const useTransfers = (input: Queries['transfer.list']['input']) =>
  useApiQuery('transfer.list', input);
export const useTransfer = (input: Queries['transfer.get']['input']) =>
  useApiQuery('transfer.get', input);
export const useTransferCommand = <N extends keyof typeof transferInvalidations>(name: N) =>
  useCommand(name, transferInvalidations[name]);
