// Before every test file: empty all tables except Prisma's migration history.
import { afterAll, beforeAll } from 'vitest';

import { prisma } from '../src/db/prisma.js';

import { assertTestDatabase } from './testDb.js';

export async function truncateAll(): Promise<void> {
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (rows.length === 0) return;
  const list = rows.map((r) => `"public"."${r.tablename.replaceAll('"', '""')}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}

beforeAll(async () => {
  assertTestDatabase(process.env.DATABASE_URL ?? '');
  await truncateAll();
});

afterAll(async () => {
  await prisma.$disconnect();
});
