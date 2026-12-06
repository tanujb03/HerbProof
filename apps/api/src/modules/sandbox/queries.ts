// sandbox.storyProgress (P48): which of the nine stops are done, derived from audit events by the
// sandbox characters since the latest S0 checkpoint (every reset replays from S0), plus this
// visitor's own skips (storyId = the web's hp_story cookie).
import { StoryProgressDTO, StoryProgressInput } from '@herbproof/shared';

import { defineQuery } from '../../core/command/defineQuery.js';
import { AppError } from '../../core/errors/AppError.js';

import { SANDBOX_ENTITY_ID, USERS, type UserKey } from './ids.js';

/** What completes each stop: these commands, by this character. */
const STOPS: { step: number; user: UserKey; commands: string[] }[] = [
  { step: 1, user: 'asha', commands: ['lot.submit'] },
  { step: 2, user: 'sunil', commands: ['operation.merge'] },
  { step: 3, user: 'sunil', commands: ['operation.process'] },
  { step: 4, user: 'sunil', commands: ['operation.split'] },
  { step: 5, user: 'meera', commands: ['transfer.receive'] },
  { step: 6, user: 'ravi', commands: ['resultSet.submit'] },
  { step: 7, user: 'iyer', commands: ['resultSet.sign'] },
  { step: 8, user: 'meera', commands: ['investigation.raise'] },
  { step: 9, user: 'farah', commands: ['investigation.clear', 'qa.openReview'] },
];

export const sandboxStoryProgress = defineQuery({
  name: 'sandbox.storyProgress',
  roles: 'ANY_MEMBER',
  input: StoryProgressInput,
  output: StoryProgressDTO,
  describe: {
    en: 'Story mode: which of the nine stops are done for this visitor',
    hi: 'कहानी मोड: इस आगंतुक के लिए नौ में से कौन-से पड़ाव पूरे हुए',
    mr: 'कथा मोड: या भेट देणाऱ्यासाठी नऊपैकी कोणते थांबे पूर्ण झाले',
  },
  handler: async (ctx, input, db) => {
    if (!ctx.isSandbox) throw new AppError('E_FORBIDDEN', { message: 'Only for the sandbox.' });
    const marker = await db.auditEvent.findFirst({
      where: {
        command: 'sandbox.storyCheckpoint',
        entityId: SANDBOX_ENTITY_ID,
        after: { path: ['checkpoint'], equals: 'S0' },
      },
      orderBy: { id: 'desc' },
      select: { id: true, createdAt: true },
    });
    const since = marker?.id ?? 0n;
    const events = await db.auditEvent.findMany({
      where: {
        id: { gt: since },
        OR: [
          ...STOPS.map((s) => ({ command: { in: s.commands }, actorUserId: USERS[s.user].id })),
          { command: 'sandbox.storyAdvance', after: { path: ['storyId'], equals: input.storyId } },
        ],
      },
      select: { command: true, actorUserId: true, after: true },
    });
    const steps = STOPS.map((s) => {
      const done = events.some(
        (e) => s.commands.includes(e.command) && e.actorUserId === USERS[s.user].id,
      );
      const advance = events.find(
        (e) =>
          e.command === 'sandbox.storyAdvance' &&
          (e.after as { step?: number } | null)?.step === s.step,
      );
      const kind = (advance?.after as { kind?: string } | null)?.kind;
      return {
        step: s.step,
        done: done || advance !== undefined,
        how: done || kind === 'DONE' ? ('DONE' as const) : advance ? ('SKIPPED' as const) : null,
      };
    });
    return {
      since: marker?.createdAt.toISOString() ?? null,
      steps,
      current: steps.find((s) => !s.done)?.step ?? null,
    };
  },
});
