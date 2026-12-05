// The single list of commands and queries. Modules register by calling define*() at import time.
import type { AnyCommandDef, AnyQueryDef } from './types.js';

const commands = new Map<string, AnyCommandDef>();
const queries = new Map<string, AnyQueryDef>();

const NAME = /^[a-z][a-zA-Z0-9]*(\.[a-z][a-zA-Z0-9]*)*$/;

function assertName(kind: string, name: string): void {
  if (!NAME.test(name))
    throw new Error(`Invalid ${kind} name "${name}" (expected e.g. lot.submit or me)`);
  // Command and query names share the Copilot tool namespace, so they must not collide.
  if (commands.has(name) || queries.has(name)) {
    throw new Error(`Duplicate registry name "${name}"`);
  }
}

export function registerCommand(def: AnyCommandDef): void {
  assertName('command', def.name);
  commands.set(def.name, def);
}

export function registerQuery(def: AnyQueryDef): void {
  assertName('query', def.name);
  queries.set(def.name, def);
}

export const getCommand = (name: string): AnyCommandDef | undefined => commands.get(name);
export const getQuery = (name: string): AnyQueryDef | undefined => queries.get(name);
export const listCommands = (): AnyCommandDef[] => [...commands.values()];
export const listQueries = (): AnyQueryDef[] => [...queries.values()];
