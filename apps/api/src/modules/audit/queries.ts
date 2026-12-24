// audit.list (SDD §12, screen 27): the active org's audit events for ORG_ADMIN, newest first by the
// time they describe (seeded history is replayed at past instants, so the sequence id alone isn't
// chronological), then by id. Cursor = base64url of { t: created_at, i: id }. Read-only (R7 rows
// are append-only).
import { AuditListInput, AuditListOutput } from '@herbproof/shared';

import { defineQuery } from '../../core/command/defineQuery.js';
import { AppError } from '../../core/errors/AppError.js';

import type { Prisma } from '../../generated/prisma/client.js';

const IST_MS = 330 * 60_000;
const DAY_MS = 86_400_000;
/** Start of an IST calendar day as an instant. */
const istDay = (d: string, plusDays = 0) =>
  new Date(Date.parse(`${d}T00:00:00Z`) - IST_MS + plusDays * DAY_MS);

function decode(cursor: string): { t: Date; i: bigint } {
  try {
    const v = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as {
      t: string;
      i: string;
    };
    return { t: new Date(v.t), i: BigInt(v.i) };
  } catch {
    throw new AppError('E_VALIDATION', { message: 'Bad cursor.' });
  }
}
const encode = (t: Date, i: bigint) =>
  Buffer.from(JSON.stringify({ t: t.toISOString(), i: i.toString() })).toString('base64url');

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
    const and: Prisma.AuditEventWhereInput[] = [{ orgId: ctx.orgId }];
    if (input.actorId) and.push({ actorUserId: input.actorId });
    if (input.command) and.push({ command: input.command });
    if (input.via) and.push({ via: input.via });
    if (input.from) and.push({ createdAt: { gte: istDay(input.from) } });
    if (input.to) and.push({ createdAt: { lt: istDay(input.to, 1) } });
    if (input.cursor) {
      const c = decode(input.cursor);
      and.push({ OR: [{ createdAt: { lt: c.t } }, { createdAt: c.t, id: { lt: c.i } }] });
    }
    const rows = await db.auditEvent.findMany({
      where: { AND: and },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: input.limit + 1,
    });
    const page = rows.slice(0, input.limit);
    const actorIds = [...new Set(page.flatMap((r) => (r.actorUserId ? [r.actorUserId] : [])))];
    const users = await db.user.findMany({
      where: { id: { in: actorIds } },
      select: { id: true, name: true },
    });
    const names = new Map(users.map((u) => [u.id, u.name]));
    const last = page.at(-1);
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
      nextCursor: rows.length > input.limit && last ? encode(last.createdAt, last.id) : null,
    };
  },
});
