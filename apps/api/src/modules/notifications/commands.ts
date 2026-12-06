// notification.markRead / markAllRead (P47): per-user read state; only visible notifications.
import { z } from 'zod';

import { NotificationMarkReadInput, NotificationMarkResult } from '@herbproof/shared';

import { defineCommand } from '../../core/command/defineCommand.js';

import { visibleTo } from './visibility.js';

import type { Ctx } from '../../core/command/types.js';
import type { Tx } from '../../db/tx.js';

async function mark(tx: Tx, ctx: Ctx, ids?: string[]): Promise<number> {
  const unread = await tx.notification.findMany({
    where: {
      ...visibleTo(ctx),
      reads: { none: { userId: ctx.user.id } },
      ...(ids && { id: { in: ids } }),
    },
    select: { id: true },
  });
  if (unread.length === 0) return 0;
  const { count } = await tx.notificationRead.createMany({
    data: unread.map((n) => ({ notificationId: n.id, userId: ctx.user.id })),
    skipDuplicates: true,
  });
  return count;
}

const describeRead = {
  en: 'Mark notifications as read',
  hi: 'सूचनाओं को पढ़ा हुआ चिह्नित करें',
  mr: 'सूचना वाचल्या म्हणून चिन्हांकित करा',
};

export const notificationMarkRead = defineCommand({
  name: 'notification.markRead',
  tier: 'DRAFT',
  roles: 'ANY_MEMBER',
  input: NotificationMarkReadInput,
  output: NotificationMarkResult,
  describe: describeRead,
  handler: async (ctx, input, tx) => ({
    userId: ctx.user.id,
    marked: await mark(tx, ctx, input.notificationIds),
  }),
  // One audit event for the reader, not one per notification.
  audit: (input, out) => [
    {
      entityType: 'USER',
      entityId: out.userId,
      after: { marked: out.marked, ids: input.notificationIds.length },
    },
  ],
});

export const notificationMarkAllRead = defineCommand({
  name: 'notification.markAllRead',
  tier: 'DRAFT',
  roles: 'ANY_MEMBER',
  input: z.object({}),
  output: NotificationMarkResult,
  describe: {
    en: 'Mark all your notifications as read',
    hi: 'अपनी सभी सूचनाओं को पढ़ा हुआ चिह्नित करें',
    mr: 'तुमच्या सर्व सूचना वाचल्या म्हणून चिन्हांकित करा',
  },
  handler: async (ctx, _input, tx) => ({ userId: ctx.user.id, marked: await mark(tx, ctx) }),
  audit: (_input, out) => [
    { entityType: 'USER', entityId: out.userId, after: { marked: out.marked, all: true } },
  ],
});
