// Sandbox commands (SDD §14, P48): reset (rate-limited; answers at once, rebuilds in the background), the seed's own
// checkpoint markers, and the visitor's "Next stop" skips. Audit events are the story's memory.

import {
  SandboxCheckpointDTO,
  SandboxCheckpointInput,
  SandboxResetDTO,
  SandboxResetInput,
  StoryAdvanceDTO,
  StoryAdvanceInput,
} from '@herbproof/shared';

import { newId, now } from '../../core/clock.js';
import { defineCommand } from '../../core/command/defineCommand.js';
import { AppError } from '../../core/errors/AppError.js';
import { isSandboxResetting, retryAfterS } from '../../core/sandboxState.js';

import { SANDBOX_ENTITY_ID } from './ids.js';
import { rebuildInBackground } from './service.js';

import type { Ctx } from '../../core/command/types.js';

const RESET_EVERY_S = 120;

function assertSandbox(ctx: Ctx): void {
  if (!ctx.isSandbox) throw new AppError('E_FORBIDDEN', { message: 'Only for the sandbox.' });
}

export const sandboxReset = defineCommand({
  name: 'sandbox.reset',
  tier: 'WRITE',
  roles: 'ANY_MEMBER',
  input: SandboxResetInput,
  output: SandboxResetDTO,
  describe: {
    en: 'Reset the shared sandbox to the story start or the finished story (once every 2 minutes)',
    hi: 'साझा सैंडबॉक्स को कहानी की शुरुआत या पूरी कहानी पर रीसेट करें (हर 2 मिनट में एक बार)',
    mr: 'सामायिक सँडबॉक्स कथेच्या सुरुवातीला किंवा पूर्ण कथेवर रीसेट करा (दर 2 मिनिटांनी एकदा)',
  },
  criticalFields: ['to'],
  handler: async (ctx, input, tx) => {
    assertSandbox(ctx);
    // A rebuild is already running: join it (concurrent resets collapse into one).
    if (isSandboxResetting()) {
      return {
        to: input.to,
        resetId: newId(),
        state: 'RESETTING' as const,
        joined: true,
        retryAfterS: retryAfterS(),
      };
    }
    // Serialise resets globally; the last committed reset decides the rate limit.
    await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(hashtext('herbproof.sandbox.reset'))`);
    const last = await tx.auditEvent.findFirst({
      where: { command: 'sandbox.reset', entityId: SANDBOX_ENTITY_ID },
      orderBy: { id: 'desc' },
      select: { createdAt: true },
    });
    const waitedS = last ? (Date.now() - last.createdAt.getTime()) / 1000 : Infinity;
    if (waitedS < RESET_EVERY_S) {
      throw new AppError('E_RATE_LIMITED', {
        message: 'The sandbox was reset less than 2 minutes ago.',
        details: { retryAfterS: Math.ceil(RESET_EVERY_S - waitedS) },
      });
    }
    return {
      to: input.to,
      resetId: newId(),
      state: 'RESETTING' as const,
      joined: false,
      retryAfterS: retryAfterS(),
    };
  },
  audit: (input, out) => [
    {
      entityType: 'SANDBOX',
      entityId: SANDBOX_ENTITY_ID,
      after: { to: input.to, resetId: out.resetId, joined: out.joined },
    },
  ],
  // After the marker commits: wipe and replay in the background; the caller gets RESETTING now.
  after: (_ctx, input, out) => {
    if (!out.joined) rebuildInBackground(input.to);
    return Promise.resolve();
  },
});

export const sandboxStoryCheckpoint = defineCommand({
  name: 'sandbox.storyCheckpoint',
  tier: 'WRITE',
  roles: 'ANY_MEMBER',
  input: SandboxCheckpointInput,
  output: SandboxCheckpointDTO,
  describe: {
    en: 'Seed only: mark a story checkpoint (S0 = before stop 1 … S9 = story complete)',
    hi: 'केवल सीड: कहानी का चेकपॉइंट दर्ज करें',
    mr: 'फक्त सीड: कथेचा चेकपॉइंट नोंदवा',
  },
  handler: (ctx, input) => {
    assertSandbox(ctx);
    if (ctx.via !== 'SYSTEM')
      throw new AppError('E_FORBIDDEN', { message: 'Only the sandbox seed records checkpoints.' });
    return Promise.resolve({ checkpoint: input.checkpoint, at: now().toISOString() });
  },
  audit: (_input, out) => [
    { entityType: 'SANDBOX', entityId: SANDBOX_ENTITY_ID, after: { checkpoint: out.checkpoint } },
  ],
});

export const sandboxStoryAdvance = defineCommand({
  name: 'sandbox.storyAdvance',
  tier: 'DRAFT',
  roles: 'ANY_MEMBER',
  input: StoryAdvanceInput,
  output: StoryAdvanceDTO,
  describe: {
    en: 'Story mode: mark a stop as skipped (or a read-only stop as done) for this visitor',
    hi: 'कहानी मोड: इस आगंतुक के लिए पड़ाव छोड़ा हुआ चिह्नित करें',
    mr: 'कथा मोड: या भेट देणाऱ्यासाठी थांबा वगळला म्हणून नोंदवा',
  },
  handler: (ctx, input) => {
    assertSandbox(ctx);
    if (input.kind === 'DONE' && input.step !== 9) {
      throw new AppError('E_VALIDATION', {
        message: 'Only stop 9 (a read) is marked done this way; others are done by doing them.',
      });
    }
    return Promise.resolve({ storyId: input.storyId, step: input.step, kind: input.kind });
  },
  audit: (_input, out) => [{ entityType: 'SANDBOX', entityId: SANDBOX_ENTITY_ID, after: out }],
});
