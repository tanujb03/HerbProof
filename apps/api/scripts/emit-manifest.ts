// Writes packages/shared/src/commands/manifest.ts from the registry. Run after adding commands.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import '../src/modules/index.js';
import { buildManifestSource } from '../src/core/command/manifest.js';

const target = fileURLToPath(
  new URL('../../../packages/shared/src/commands/manifest.ts', import.meta.url),
);
writeFileSync(target, buildManifestSource());
console.log(`manifest written: ${target}`);
