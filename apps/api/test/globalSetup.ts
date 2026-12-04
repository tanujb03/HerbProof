// Once per `vitest run`: rebuild the test schema from the migrations.
// Owner decision (2026-12-04): drop + recreate `public` on the :5433 test DB, then `migrate deploy`.
// Same result as `prisma migrate reset`, which Prisma blocks for unattended agents and CI.
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import pg from 'pg';

import { assertTestDatabase, TEST_DATABASE_URL } from './testDb.js';

export default async function setup(): Promise<void> {
  assertTestDatabase(TEST_DATABASE_URL);

  const client = new pg.Client({ connectionString: TEST_DATABASE_URL });
  await client.connect();
  try {
    await client.query('DROP SCHEMA IF EXISTS public CASCADE');
    await client.query('CREATE SCHEMA public');
  } finally {
    await client.end();
  }

  execSync('pnpm exec prisma migrate deploy', {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: 'pipe',
  });
}
