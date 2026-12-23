// Lot queries (SDD §12.4): lot.list, lot.get, lot.history.
import {
  LotDetailDTO,
  LotGetInput,
  LotHistoryInput,
  LotHistoryOutput,
  LotListInput,
  LotListOutput,
} from '@herbproof/shared';

import { canSeeLot } from '../../core/authz/policies.js';
import { defineQuery } from '../../core/command/defineQuery.js';
import { AppError } from '../../core/errors/AppError.js';

import { lotInclude, toLotView } from './dto.js';

import type { Prisma } from '../../generated/prisma/client.js';

// ── Cursor: opaque base64url of { updatedAt, id }; ordering (updated_at desc, id desc) is stable. ──
function encodeCursor(updatedAt: Date, id: string): string {
  return Buffer.from(JSON.stringify({ u: updatedAt.toISOString(), i: id })).toString('base64url');
}
function decodeCursor(cursor: string): { u: Date; i: string } {
  try {
    const v = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as {
      u: string;
      i: string;
    };
    const u = new Date(v.u);
    if (Number.isNaN(u.getTime()) || typeof v.i !== 'string') throw new Error('bad cursor');
    return { u, i: v.i };
  } catch {
    throw new AppError('E_VALIDATION', { message: 'Invalid cursor.', field: 'cursor' });
  }
}

export const lotList = defineQuery({
  name: 'lot.list',
  roles: 'ANY_MEMBER',
  input: LotListInput,
  output: LotListOutput,
  describe: {
    en: 'List the lots your organisation holds (filter by status, material, site, alert, code)',
    hi: 'आपके संगठन के पास मौजूद लॉट की सूची (स्थिति, सामग्री, स्थल, अलर्ट, कोड से छाँटें)',
    mr: 'तुमच्या संस्थेकडे असलेल्या लॉटची यादी (स्थिती, साहित्य, ठिकाण, सूचना, कोडनुसार)',
  },
  handler: async (ctx, input, db) => {
    const and: Prisma.LotWhereInput[] = [{ holderOrgId: ctx.orgId }];
    and.push(
      input.status?.length ? { status: { in: input.status } } : { status: { not: 'DEPLETED' } },
    );
    if (input.materialId) and.push({ materialId: input.materialId });
    if (input.siteId) and.push({ siteId: input.siteId });
    if (input.alert === 'RECALLED') and.push({ recalledAt: { not: null } });
    if (input.alert === 'UNDER_INVESTIGATION') {
      and.push({ recalledAt: null, flags: { some: { status: 'OPEN' } } });
    }
    if (input.q) {
      and.push({
        OR: [
          { code: { startsWith: input.q, mode: 'insensitive' } },
          { material: { botanicalName: { contains: input.q, mode: 'insensitive' } } },
          { material: { commonNames: { has: input.q } } },
        ],
      });
    }
    if (input.cursor) {
      const c = decodeCursor(input.cursor);
      and.push({ OR: [{ updatedAt: { lt: c.u } }, { updatedAt: c.u, id: { lt: c.i } }] });
    }

    const rows = await db.lot.findMany({
      where: { AND: and },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: input.limit + 1,
      include: lotInclude,
    });
    const page = rows.slice(0, input.limit);
    const last = page.at(-1);
    const derived = page.filter((l) => l.originType === 'DERIVED').map((l) => l.id);
    const pairs = derived.length
      ? await db.lineageEdge.groupBy({
          by: ['childLotId', 'parentLotId'],
          where: { childLotId: { in: derived } },
        })
      : [];
    const inputCounts: Record<string, number> = {};
    for (const p of pairs) inputCounts[p.childLotId] = (inputCounts[p.childLotId] ?? 0) + 1;
    return {
      items: page.map((l) => toLotView(l, ctx.orgId)),
      nextCursor: rows.length > input.limit && last ? encodeCursor(last.updatedAt, last.id) : null,
      inputCounts,
    };
  },
  copilot: { expose: true },
});

async function findVisibleLot(
  db: Parameters<typeof canSeeLot>[0],
  ctx: Parameters<typeof canSeeLot>[1],
  where: Prisma.LotWhereUniqueInput,
) {
  const lot = await db.lot.findUnique({ where, include: lotInclude });
  // Drafts are private to their org; everything else follows the SDD §4.4 visibility rules.
  const visible =
    lot &&
    (lot.status === 'DRAFT' ? lot.originOrgId === ctx.orgId : await canSeeLot(db, ctx, lot.id));
  if (!lot || !visible) throw new AppError('E_NOT_FOUND', { message: 'Lot not found.' });
  return lot;
}

export const lotGet = defineQuery({
  name: 'lot.get',
  roles: 'ANY_MEMBER',
  input: LotGetInput,
  output: LotDetailDTO,
  describe: {
    en: 'Show a lot by its code: status, alert, holder, origin and record counts',
    hi: 'कोड से लॉट दिखाएँ: स्थिति, अलर्ट, धारक, मूल और रिकॉर्ड की गिनती',
    mr: 'कोडनुसार लॉट दाखवा: स्थिती, सूचना, धारक, मूळ आणि नोंदींची संख्या',
  },
  handler: async (ctx, input, db) => {
    const lot = await findVisibleLot(
      db,
      ctx,
      input.code ? { code: input.code } : { id: input.lotId ?? '' },
    );
    const amendmentIds = (
      await db.lotAmendment.findMany({ where: { lotId: lot.id }, select: { id: true } })
    ).map((a) => a.id);
    const [lineage, custody, lab, qa, evidence, history] = await Promise.all([
      db.lineageEdge.count({ where: { OR: [{ parentLotId: lot.id }, { childLotId: lot.id }] } }),
      db.transfer.count({ where: { lotId: lot.id } }),
      db.sample.count({ where: { lotId: lot.id } }),
      db.qaReview.count({ where: { lotId: lot.id } }),
      db.evidence.count({ where: { linkedType: 'LOT', linkedId: lot.id } }),
      db.auditEvent.count({ where: { entityId: { in: [lot.id, ...amendmentIds] } } }),
    ]);
    return {
      ...toLotView(lot, ctx.orgId),
      counts: { lineage, custody, lab, qa, evidence, history },
    };
  },
  copilot: { expose: true },
});

export const lotHistory = defineQuery({
  name: 'lot.history',
  roles: 'ANY_MEMBER',
  input: LotHistoryInput,
  output: LotHistoryOutput,
  describe: {
    en: 'Show the change history of a lot, newest first',
    hi: 'लॉट के बदलावों का इतिहास दिखाएँ, नवीनतम पहले',
    mr: 'लॉटमधील बदलांचा इतिहास दाखवा, नवीनतम आधी',
  },
  handler: async (ctx, input, db) => {
    const lot = await findVisibleLot(db, ctx, { id: input.lotId });
    const amendmentIds = (
      await db.lotAmendment.findMany({ where: { lotId: lot.id }, select: { id: true } })
    ).map((a) => a.id);
    let before: bigint | undefined;
    if (input.cursor) {
      if (!/^\d+$/.test(input.cursor))
        throw new AppError('E_VALIDATION', { message: 'Invalid cursor.', field: 'cursor' });
      before = BigInt(input.cursor);
    }
    const events = await db.auditEvent.findMany({
      where: {
        entityId: { in: [lot.id, ...amendmentIds] },
        ...(before !== undefined && { id: { lt: before } }),
      },
      orderBy: { id: 'desc' },
      take: input.limit + 1,
    });
    const page = events.slice(0, input.limit);
    const orgIds = [...new Set(page.map((e) => e.orgId).filter((x): x is string => x !== null))];
    const orgs = new Map(
      (
        await db.organization.findMany({
          where: { id: { in: orgIds } },
          select: { id: true, name: true },
        })
      ).map((o) => [o.id, o]),
    );
    return {
      items: page.map((e) => {
        const own = e.orgId === ctx.orgId;
        return {
          id: e.id.toString(),
          command: e.command,
          entityType: e.entityType,
          at: e.createdAt.toISOString(),
          via: e.via,
          org: e.orgId ? (orgs.get(e.orgId) ?? null) : null,
          own,
          // Another org's internal before/after is never shown (R12).
          ...(own && { before: e.before ?? undefined, after: e.after ?? undefined }),
        };
      }),
      nextCursor: events.length > input.limit ? (page.at(-1)?.id.toString() ?? null) : null,
    };
  },
  copilot: { expose: true },
});
