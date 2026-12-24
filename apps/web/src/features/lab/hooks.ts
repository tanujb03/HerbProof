'use client';

// Lab (SDD §12.6): samples, test orders, result sets.
import { useApiQuery, useCommand, type Invalidation } from '@/lib/api/hooks';

import type { CommandName, Queries } from '@/lib/api/registry';

const orders = [
  'testOrder.list',
  'testOrder.summary',
  'testOrder.get',
  'sample.list',
  'sample.summary',
  'mywork.queue',
  'lot.get',
  'lot.records',
] as const;
const results = [
  'resultSet.get',
  'resultSet.evaluate',
  'testOrder.get',
  'testOrder.list',
  'testOrder.summary',
  'sample.list',
  'sample.summary',
  'mywork.queue',
] as const;

export const labInvalidations = {
  'sample.create': [
    'sample.list',
    'sample.summary',
    'lot.get',
    'lot.records',
    'lot.list',
    'lot.summary',
    'lot.history',
    'mywork.queue',
  ],
  'sample.send': ['sample.list', 'sample.summary', 'lot.get', 'lot.records', 'mywork.queue'],
  'testOrder.request': orders,
  'testOrder.retest': orders,
  'testOrder.accept': orders,
  'testOrder.reject': orders,
  'resultSet.saveDraft': ['resultSet.get', 'resultSet.evaluate'],
  'resultSet.submit': results,
  'resultSet.return': results,
  'resultSet.sign': [...results, 'qa.list', 'qa.queue', 'qa.summary', 'lot.get', 'lot.records'],
  'resultSet.startAmendment': results,
} as const satisfies Partial<Record<CommandName, Invalidation>>;

export const useSamples = (input: Queries['sample.list']['input']) =>
  useApiQuery('sample.list', input);
export const useTestOrders = (input: Queries['testOrder.list']['input']) =>
  useApiQuery('testOrder.list', input);
export const useTestOrder = (input: Queries['testOrder.get']['input']) =>
  useApiQuery('testOrder.get', input);
export const useResultSet = (input: Queries['resultSet.get']['input']) =>
  useApiQuery('resultSet.get', input);
export const useEvaluation = (input: Queries['resultSet.evaluate']['input']) =>
  useApiQuery('resultSet.evaluate', input);
export const useLabCommand = <N extends keyof typeof labInvalidations>(name: N) =>
  useCommand(name, labInvalidations[name]);
