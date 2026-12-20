// TanStack Query keys (P54): every key is `[queryName, input]`, so a command invalidates a whole query
// family by its name prefix (`['lot.get']` covers every lot). Use these factories, never ad-hoc keys.
import type { QueryName, Queries } from './registry';

export const keyOf = <N extends QueryName>(name: N, input: Queries[N]['input']) =>
  [name, input] as const;

const empty = {} as Record<string, never>;

export const queryKeys = {
  me: () => keyOf('me', empty),
  mywork: () => keyOf('mywork.queue', empty),
  lots: {
    list: (i: Queries['lot.list']['input']) => keyOf('lot.list', i),
    get: (i: Queries['lot.get']['input']) => keyOf('lot.get', i),
    history: (i: Queries['lot.history']['input']) => keyOf('lot.history', i),
  },
  lineage: {
    trace: (i: Queries['lineage.trace']['input']) => keyOf('lineage.trace', i),
    recallImpact: (i: Queries['lineage.recallImpact']['input']) => keyOf('lineage.recallImpact', i),
  },
  transfers: {
    list: (i: Queries['transfer.list']['input']) => keyOf('transfer.list', i),
    get: (i: Queries['transfer.get']['input']) => keyOf('transfer.get', i),
  },
  lab: {
    samples: (i: Queries['sample.list']['input']) => keyOf('sample.list', i),
    orders: (i: Queries['testOrder.list']['input']) => keyOf('testOrder.list', i),
    order: (i: Queries['testOrder.get']['input']) => keyOf('testOrder.get', i),
    resultSet: (i: Queries['resultSet.get']['input']) => keyOf('resultSet.get', i),
    evaluate: (i: Queries['resultSet.evaluate']['input']) => keyOf('resultSet.evaluate', i),
  },
  qa: {
    list: (i: Queries['qa.list']['input']) => keyOf('qa.list', i),
    dossier: (i: Queries['qa.dossier']['input']) => keyOf('qa.dossier', i),
  },
  catalog: {
    materials: (i: Queries['material.search']['input']) => keyOf('material.search', i),
    specs: (i: Queries['spec.list']['input']) => keyOf('spec.list', i),
    spec: (i: Queries['spec.get']['input']) => keyOf('spec.get', i),
    compare: (i: Queries['spec.compare']['input']) => keyOf('spec.compare', i),
    sites: () => keyOf('site.list', empty),
  },
  org: {
    members: () => keyOf('org.members', empty),
    partners: () => keyOf('partner.list', empty),
    storage: () => keyOf('storage.usage', empty),
  },
  notifications: (i: Queries['notification.list']['input']) => keyOf('notification.list', i),
  sandbox: {
    story: (i: Queries['sandbox.storyProgress']['input']) => keyOf('sandbox.storyProgress', i),
  },
} as const;
