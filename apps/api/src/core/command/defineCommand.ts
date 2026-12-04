import { registerCommand } from './registry.js';

import type { CommandDef, Scope } from './types.js';

/** Identity function that also registers the command. Duplicate names throw at boot. */
export function defineCommand<I, O, S extends Scope = 'ORG'>(
  def: CommandDef<I, O, S>,
): CommandDef<I, O, S> {
  registerCommand(def);
  return def;
}
