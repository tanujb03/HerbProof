// R7: one audit_event per affected entity, written in the command's transaction.
import { toJsonSafe } from '../canonical.js';

import type { Tx } from '../../db/tx.js';
import type { AuditEntry, Ctx, UserCtx } from '../command/types.js';

type JsonInput = Parameters<Tx['auditEvent']['create']>[0]['data']['after'];

export async function writeAuditEvents(
  tx: Tx,
  ctx: Ctx | UserCtx,
  command: string,
  entries: AuditEntry[],
): Promise<string[]> {
  const rows = await tx.auditEvent.createManyAndReturn({
    data: entries.map((e) => ({
      orgId: ctx.orgId ?? e.orgId ?? null,
      actorUserId: ctx.user.id,
      command,
      entityType: e.entityType,
      entityId: e.entityId,
      before: (e.before === undefined ? undefined : toJsonSafe(e.before)) as JsonInput,
      after: (e.after === undefined ? undefined : toJsonSafe(e.after)) as JsonInput,
      via: ctx.via,
      copilotTaskId: ctx.copilot?.taskId ?? null,
      requestId: ctx.requestId,
    })),
    select: { id: true },
  });
  return rows.map((r) => r.id.toString());
}
