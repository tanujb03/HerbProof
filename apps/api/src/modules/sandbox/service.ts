// Sandbox rebuild (SDD §14, P48): wipe + restore + replay. Used by `pnpm seed`, `sandbox.reset` and
// at start-up (production gets its sandbox without a shell).
import { env } from '../../config/env.js';
import { logger } from '../../core/logger.js';
import { prisma } from '../../db/prisma.js';

import { ORGS } from './ids.js';
import { baseStory, playStory } from './seed/story.js';
import { resetWorld } from './seed/world.js';

export type ResetTarget = 'S0' | 'FULL';

let running: Promise<number> | null = null;

/** Rebuild the shared sandbox to S0 (before stop 1) or FULL (story complete). Returns ms taken. */
export function rebuildSandbox(to: ResetTarget = 'FULL'): Promise<number> {
  // One rebuild at a time in this process; a second caller waits for the running one.
  running ??= (async () => {
    const t0 = performance.now();
    try {
      const world = await resetWorld();
      await baseStory(world);
      await playStory(world, to === 'FULL' ? 9 : 0);
      const ms = Math.round(performance.now() - t0);
      logger.info({ to, ms }, 'sandbox rebuilt');
      return ms;
    } finally {
      running = null;
    }
  })();
  return running;
}

/** Start-up: seed the sandbox once if it has never been seeded (no story lot yet). */
export async function ensureSandbox(): Promise<void> {
  if (!env.SANDBOX_ENABLED) return;
  const seeded = await prisma.lot.findFirst({
    where: { code: 'COL-A-01', originOrgId: ORGS.colA.id },
    select: { id: true },
  });
  if (seeded) return;
  logger.info('sandbox not seeded yet; seeding');
  await rebuildSandbox('FULL');
}
