// Sandbox rebuild (SDD §14, P48): wipe + restore + replay. Used by `pnpm seed`, `sandbox.reset` and
// at start-up (production gets its sandbox without a shell).
import { env } from '../../config/env.js';
import { logger } from '../../core/logger.js';
import { startSandboxJob } from '../../core/sandboxState.js';
import { prisma } from '../../db/prisma.js';
import { clearImpactCache } from '../lineage/cache.js';

import { ORGS } from './ids.js';
import { baseStory, playStory } from './seed/story.js';
import { timeline } from './seed/timeline.js';
import { resetWorld } from './seed/world.js';

export type ResetTarget = 'S0' | 'FULL';

async function rebuild(to: ResetTarget): Promise<number> {
  const t0 = performance.now();
  // The story replays at past instants counted back from today (seed/timeline.ts).
  const T = timeline(new Date());
  const world = await resetWorld();
  await baseStory(world, T);
  await playStory(world, to === 'FULL' ? 9 : 0, T);
  clearImpactCache(); // cached impact sets may name lots the wipe removed
  const ms = Math.round(performance.now() - t0);
  logger.info({ to, ms }, 'sandbox rebuilt');
  return ms;
}

/** Rebuild the shared sandbox to S0 (before stop 1) or FULL (story complete); joins a running one. */
export function rebuildSandbox(to: ResetTarget = 'FULL'): Promise<number> {
  return startSandboxJob(to, () => rebuild(to)).done;
}

/** Start a rebuild without waiting for it (the reset endpoint answers at once). */
export function rebuildInBackground(to: ResetTarget): { joined: boolean } {
  const { joined, done } = startSandboxJob(to, () => rebuild(to));
  done.catch((err: unknown) => {
    logger.error({ err, to }, 'sandbox rebuild failed');
  });
  return { joined };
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
  rebuildInBackground('FULL');
}
