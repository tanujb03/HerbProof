import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import '../../modules/index.js';

import { buildManifestSource } from './manifest.js';

// The committed client manifest must match the registry (regenerate: pnpm --filter @herbproof/api manifest).
describe('packages/shared command manifest', () => {
  it('is up to date', () => {
    const committed = readFileSync(
      fileURLToPath(
        new URL('../../../../../packages/shared/src/commands/manifest.ts', import.meta.url),
      ),
      'utf8',
    ).replaceAll('\r\n', '\n');
    expect(committed).toBe(buildManifestSource());
  });
});
