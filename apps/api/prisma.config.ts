// Prisma 7 CLI config (SDD §7): the DB URL lives here, not in schema.prisma.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { defineConfig, env } from 'prisma/config';

// Same rule as src/config/env.ts: the repo-root `.env` fills only unset variables.
const rootEnvFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(rootEnvFile)) {
  process.loadEnvFile(rootEnvFile);
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed/index.ts',
  },
  datasource: {
    // Migrations need a direct connection (advisory locks don't work through Neon's pooler).
    // DIRECT_URL is set where a pooler is in front of DATABASE_URL (production); locally both are direct.
    url: process.env.DIRECT_URL ? process.env.DIRECT_URL : env('DATABASE_URL'),
  },
});
