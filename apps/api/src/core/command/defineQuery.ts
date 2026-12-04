import { registerQuery } from './registry.js';

import type { QueryDef, Scope } from './types.js';

/** Identity function that also registers the query. Duplicate names throw at boot. */
export function defineQuery<I, O, S extends Scope = 'ORG'>(
  def: QueryDef<I, O, S>,
): QueryDef<I, O, S> {
  registerQuery(def);
  return def;
}
