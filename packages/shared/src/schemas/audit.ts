// Audit log (screen 27, SDD §12 audit.list, R7): the active org's audit events, newest first, for
// ORG_ADMIN. Filters: actor, command, via, and an IST date range (inclusive days); sandbox
// housekeeping hidden by default.
import { z } from 'zod';

import { Via } from '../enums.js';

export const AuditListInput = z.object({
  actorId: z.uuid().optional(),
  command: z
    .string()
    .trim()
    .regex(/^[a-zA-Z]+\.[a-zA-Z]+$/)
    .optional(),
  via: z.enum(Via).optional(),
  /** YYYY-MM-DD, India time, inclusive. */
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  /**
   * Sandbox housekeeping (sandbox.switchUser, sandbox.storyCheckpoint …) is hidden unless this is
   * true or the command filter names a sandbox command (10a). GET sends it as "true" / "false".
   */
  includeSandbox: z.preprocess((v) => v === true || v === 'true', z.boolean()).optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const AuditEventDTO = z.object({
  /** The event's sequence id (bigint as a string). */
  id: z.string(),
  at: z.string(),
  actor: z.object({ id: z.uuid(), name: z.string() }).nullable(),
  command: z.string(),
  entityType: z.string(),
  entityId: z.uuid(),
  via: z.enum(Via),
  before: z.unknown(),
  after: z.unknown(),
  requestId: z.string().nullable(),
});
export type AuditEventDTO = z.infer<typeof AuditEventDTO>;

export const AuditListOutput = z.object({
  items: z.array(AuditEventDTO),
  nextCursor: z.string().nullable(),
});
