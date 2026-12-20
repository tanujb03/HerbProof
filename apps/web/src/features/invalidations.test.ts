import { describe, expect, it } from 'vitest';

import { MULTIPART_COMMANDS } from '@/lib/api/registry';
import { MANIFEST } from '@herbproof/shared';

import { invalidations } from './invalidations';

describe('command invalidations', () => {
  const jsonCommands = MANIFEST.commands
    .map((c) => c.name)
    .filter((n) => !(MULTIPART_COMMANDS as readonly string[]).includes(n));

  it('every API command lists what it makes stale', () => {
    const missing = jsonCommands.filter((n) => !(n in invalidations));
    expect(missing).toEqual([]);
  });

  it('lists no command the API does not have', () => {
    const unknown = Object.keys(invalidations).filter((n) => !jsonCommands.includes(n));
    expect(unknown).toEqual([]);
  });

  it('ledger commands refresh lots, lineage and My Work', () => {
    expect(invalidations['operation.merge']).toEqual(
      expect.arrayContaining(['lot.list', 'lot.get', 'mywork.queue']),
    );
    expect(invalidations['sandbox.reset']).toBe('*');
  });
});
