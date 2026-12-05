// Notifications (SDD §6.3 step 7): written in the command's transaction, so they exist only if the
// command committed. Delivery/UI arrives with the notifications module.
import { v7 as uuidv7 } from 'uuid';

import type { Tx } from '../../db/tx.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { Role } from '../../generated/prisma/enums.js';

export interface NotifyArgs {
  orgId: string;
  type: string;
  entityType: string;
  entityId: string;
  payload?: Record<string, unknown>;
  userId?: string;
  roleTarget?: Role;
}

export async function notify(tx: Tx, n: NotifyArgs): Promise<string> {
  const id = uuidv7();
  await tx.notification.create({
    data: {
      id,
      orgId: n.orgId,
      userId: n.userId ?? null,
      roleTarget: n.roleTarget ?? null,
      type: n.type,
      entityType: n.entityType,
      entityId: n.entityId,
      payload: (n.payload ?? {}) as Prisma.InputJsonObject,
    },
  });
  return id;
}
