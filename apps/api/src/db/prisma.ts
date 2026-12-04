// One PrismaClient per process, over the pg driver adapter (Prisma 7, SDD §7, §18).
import { PrismaPg } from '@prisma/adapter-pg';

import { env } from '../config/env.js';
import { PrismaClient } from '../generated/prisma/client.js';

// Render free + Neon: keep the pool small (SDD §18: connection_limit=5).
const adapter = new PrismaPg({ connectionString: env.DATABASE_URL, max: 5 });

export const prisma = new PrismaClient({ adapter });

/** Called by main.ts on SIGTERM/SIGINT, after the HTTP server has stopped accepting requests. */
export async function disconnectPrisma(): Promise<void> {
  await prisma.$disconnect();
}
