// audit.list (SDD §12, screen 27): the active org's audit events for ORG_ADMIN, newest first by the
// time they describe (seeded history is replayed at past instants, so the sequence id alone isn't
// chronological), then by id. Cursor = base64url of { t: created_at, i: id }. Read-only (R7 rows
// are append-only).
import { AuditListInput, AuditListOutput } from '@herbproof/shared';

import { defineQuery } from '../../core/command/defineQuery.js';
import { AppError } from '../../core/errors/AppError.js';
import { Prisma } from '../../generated/prisma/client.js';

const IST_MS = 330 * 60_000;
const DAY_MS = 86_400_000;
/** Start of an IST calendar day as an instant. */
const istDay = (d: string, plusDays = 0) =>
  new Date(Date.parse(`${d}T00:00:00Z`) - IST_MS + plusDays * DAY_MS);

/** Cursor = the last row's exact created_at (microseconds, as text) and id. */
function decode(cursor: string): { t: string; i: bigint } {
  try {
    const v = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as {
      t: string;
      i: string;
    };
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(v.t)) throw new Error('t');
    return { t: v.t, i: BigInt(v.i) };
  } catch {
    throw new AppError('E_VALIDATION', { message: 'Bad cursor.' });
  }
}
const encode = (t: string, i: bigint) =>
  Buffer.from(JSON.stringify({ t, i: i.toString() })).toString('base64url');

export const auditList = defineQuery({
  name: 'audit.list',
  roles: ['ORG_ADMIN'],
  input: AuditListInput,
  output: AuditListOutput,
  describe: {
    en: 'List your organisation’s audit events, newest first (filter by actor, command, channel, dates)',
    hi: 'आपके संगठन की ऑडिट घटनाएँ, नवीनतम पहले (कर्ता, कमांड, माध्यम, तारीख़ से छानें)',
    mr: 'तुमच्या संस्थेच्या ऑडिट नोंदी, नवीनतम आधी (कर्ता, आदेश, माध्यम, तारखांनुसार गाळा)',
  },
  handler: async (ctx, input, db) => {
    // The page is chosen in SQL so the cursor compares (created_at, id) as a row value at full
    // microsecond precision (a JS Date has milliseconds only, and older rows keep microseconds).
    const where: Prisma.Sql[] = [Prisma.sql`org_id = ${ctx.orgId}::uuid`];
    if (input.actorId) where.push(Prisma.sql`actor_user_id = ${input.actorId}::uuid`);
    if (input.command) where.push(Prisma.sql`command = ${input.command}`);
    // Sandbox housekeeping (role switches, story checkpoints) drowns the real events: hidden unless
    // asked for, or unless the command filter names one.
    else if (!input.includeSandbox) where.push(Prisma.sql`command NOT LIKE 'sandbox.%'`);
    if (input.via) where.push(Prisma.sql`via = ${input.via}::"Via"`);
    if (input.from) where.push(Prisma.sql`created_at >= ${istDay(input.from)}`);
    if (input.to) where.push(Prisma.sql`created_at < ${istDay(input.to, 1)}`);
    if (input.cursor) {
      const c = decode(input.cursor);
      where.push(Prisma.sql`(created_at, id) < (${c.t}::timestamptz, ${c.i})`);
    }
    const picked = await db.$queryRaw<{ id: bigint; t: string }[]>`
      SELECT id, to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS t
      FROM audit_event
      WHERE ${Prisma.join(where, ' AND ')}
      ORDER BY created_at DESC, id DESC
      LIMIT ${input.limit + 1}`;
    const pageIds = picked.slice(0, input.limit);
    const byId = new Map(
      (await db.auditEvent.findMany({ where: { id: { in: pageIds.map((r) => r.id) } } })).map(
        (r) => [r.id, r],
      ),
    );
    const rows = pageIds.flatMap((r) => {
      const row = byId.get(r.id);
      return row ? [row] : [];
    });
    const page = rows;
    const actorIds = [...new Set(page.flatMap((r) => (r.actorUserId ? [r.actorUserId] : [])))];
    const users = await db.user.findMany({
      where: { id: { in: actorIds } },
      select: { id: true, name: true },
    });
    const names = new Map(users.map((u) => [u.id, u.name]));
    const last = pageIds.at(-1);
    return {
      items: page.map((r) => ({
        id: r.id.toString(),
        at: r.createdAt.toISOString(),
        actor: r.actorUserId
          ? { id: r.actorUserId, name: names.get(r.actorUserId) ?? r.actorUserId.slice(0, 8) }
          : null,
        command: r.command,
        entityType: r.entityType,
        entityId: r.entityId,
        via: r.via,
        before: r.before ?? null,
        after: r.after ?? null,
        requestId: r.requestId,
      })),
      nextCursor: picked.length > input.limit && last ? encode(last.t, last.id) : null,
    };
  },
});
