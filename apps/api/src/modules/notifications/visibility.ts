// Which notifications a member sees (P47): the active org's org-wide ones, those addressed to them,
// and those targeted at a role they hold. Read state is per user (notification_read).
import type { Ctx } from '../../core/command/types.js';
import type { Prisma } from '../../generated/prisma/client.js';

export function visibleTo(ctx: Ctx): Prisma.NotificationWhereInput {
  return {
    orgId: ctx.orgId,
    AND: [
      { OR: [{ userId: null }, { userId: ctx.user.id }] },
      { OR: [{ roleTarget: null }, { roleTarget: { in: [...ctx.roles] } }] },
    ],
  };
}
