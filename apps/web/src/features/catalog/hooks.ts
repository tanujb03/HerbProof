'use client';

// Catalog, specs and sites (SDD §12.10).
import { useApiQuery, useCommand, type Invalidation } from '@/lib/api/hooks';

import type { CommandName, Queries } from '@/lib/api/registry';

const specs = ['spec.list', 'spec.get', 'spec.compare'] as const;

export const catalogInvalidations = {
  'material.create': ['material.search'],
  'catalog.seedDefaults': ['material.search', ...specs],
  'spec.create': specs,
  'specVersion.createDraft': specs,
  'specVersion.updateDraft': specs,
  'specVersion.approve': [...specs, 'mywork.queue'],
  'specVersion.retire': specs,
  'site.create': ['site.list'],
  'site.update': ['site.list'],
} as const satisfies Partial<Record<CommandName, Invalidation>>;

export const useMaterials = (input: Queries['material.search']['input']) =>
  useApiQuery('material.search', input);
export const useSpecs = (input: Queries['spec.list']['input']) => useApiQuery('spec.list', input);
export const useSpec = (input: Queries['spec.get']['input']) => useApiQuery('spec.get', input);
export const useSites = () => useApiQuery('site.list', {});
export const useCatalogCommand = <N extends keyof typeof catalogInvalidations>(name: N) =>
  useCommand(name, catalogInvalidations[name]);
