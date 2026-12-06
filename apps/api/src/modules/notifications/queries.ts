// notification.list (P47): unread first, then read; newest first within each; cursor-paged.
import { NotificationListInput, NotificationListOutput } from '@herbproof/shared';

import { defineQuery } from '../../core/command/defineQuery.js';
import { AppError } from '../../core/errors/AppError.js';

import { visibleTo } from './visibility.js';

import type { Prisma } from '../../generated/prisma/client.js';

const toDTO = (
  n: {
    id: string;
    type: string;
    entityType: string;
    entityId: string;
    payload: unknown;
    createdAt: Date;
  },
  read: boolean,
) => ({
  id: n.id,
  type: n.type,
  entityType: n.entityType,
  entityId: n.entityId,
  payload: (n.payload ?? {}) as Record<string, unknown>,
  createdAt: n.createdAt.toISOString(),
  read,
});

export const notificationList = defineQuery({
  name: 'notification.list',
  roles: 'ANY_MEMBER',
  input: NotificationListInput,
  output: NotificationListOutput,
  describe: {
    en: 'List your notifications, unread first',
    hi: 'अपनी सूचनाएँ देखें, अपठित पहले',
    mr: 'तुमच्या सूचना पाहा, न वाचलेल्या आधी',
  },
  handler: async (ctx, input, db) => {
    const base = visibleTo(ctx);
    const unreadWhere: Prisma.NotificationWhereInput = {
      ...base,
      reads: { none: { userId: ctx.user.id } },
    };
    const readWhere: Prisma.NotificationWhereInput = {
      ...base,
      reads: { some: { userId: ctx.user.id } },
    };
    // Cursor "u:<id>" (still in unread) or "r:<id>" (in read); ids are uuidv7, so time-ordered.
    let phase: 'u' | 'r' = 'u';
    let before: string | undefined;
    if (input.cursor) {
      const m = /^([ur]):([0-9a-f-]{36})$/.exec(input.cursor);
      if (!m) throw new AppError('E_VALIDATION', { message: 'Invalid cursor.', field: 'cursor' });
      phase = m[1] as 'u' | 'r';
      before = m[2];
    }
    const items: ReturnType<typeof toDTO>[] = [];
    let nextCursor: string | null = null;
    if (phase === 'u') {
      const unread = await db.notification.findMany({
        where: { ...unreadWhere, ...(before && { id: { lt: before } }) },
        orderBy: { id: 'desc' },
        take: input.limit + 1,
      });
      items.push(...unread.slice(0, input.limit).map((n) => toDTO(n, false)));
      if (unread.length > input.limit) nextCursor = `u:${items.at(-1)?.id ?? ''}`;
      before = undefined;
    }
    if (nextCursor === null && items.length < input.limit) {
      const room = input.limit - items.length;
      const read = await db.notification.findMany({
        where: { ...readWhere, ...(before && { id: { lt: before } }) },
        orderBy: { id: 'desc' },
        take: room + 1,
      });
      items.push(...read.slice(0, room).map((n) => toDTO(n, true)));
      if (read.length > room) nextCursor = `r:${items.at(-1)?.id ?? ''}`;
    }
    const unreadCount = await db.notification.count({ where: unreadWhere });
    return { items, unread: unreadCount, nextCursor };
  },
});
