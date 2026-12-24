// Lot queries (SDD §12.4): lot.list, lot.get, lot.history.
import { z } from 'zod';

import {
  LotDetailDTO,
  LotGetInput,
  LotHistoryInput,
  LotHistoryOutput,
  LotListInput,
  LotListOutput,
  LotRecordsInput,
  LotRecordsOutput,
  LotSummaryOutput,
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

export const lotRecords = defineQuery({
  name: 'lot.records',
  roles: 'ANY_MEMBER',
  input: LotRecordsInput,
  output: LotRecordsOutput,
  describe: {
    en: 'Show a lot’s ledger, custody, lab orders and QA reviews (your organisation’s part)',
    hi: 'लॉट का खाता, अभिरक्षा, लैब ऑर्डर और QA समीक्षाएँ दिखाएँ (आपके संगठन का हिस्सा)',
    mr: 'लॉटचा हिशोब, ताबा, लॅब ऑर्डर आणि QA पुनरावलोकने दाखवा (तुमच्या संस्थेचा भाग)',
  },
  handler: async (ctx, input, db) => {
    const lot = await findVisibleLot(db, ctx, { id: input.lotId });
    const org = ctx.orgId;
    // The ledger is the holder's own book: only the current holder sees it (R12).
    const isHolder = lot.holderOrgId === org;

    // Custody: only transfers this org sent or received (R12).
    const transfers = await db.transfer.findMany({
      where: { lotId: lot.id, OR: [{ fromOrgId: org }, { toOrgId: org }] },
      orderBy: { dispatchedAt: 'asc' },
      include: { fromOrg: { select: { name: true } }, toOrg: { select: { name: true } } },
    });

    let ledger: z.infer<typeof LotRecordsOutput>['ledger'] = null;
    if (isHolder) {
      // IN = the latest receipt into this org, else the declared quantity.
      const receipt = [...transfers]
        .reverse()
        .find((t) => t.toOrgId === lot.holderOrgId && t.receivedG !== null);
      const since = receipt?.receivedAt ?? null;
      const inputs = await db.operationInput.findMany({
        where: {
          lotId: lot.id,
          operation: {
            orgId: org,
            type: { not: 'RECEIVE' },
            ...(since && { performedAt: { gte: since } }),
          },
        },
        include: {
          operation: {
            select: {
              type: true,
              outputs: { select: { lot: { select: { status: true } }, qtyG: true } },
            },
          },
        },
      });
      const lines: { kind: 'output' | 'sample'; category: string; g: string }[] = [];
      let sampled = 0n;
      for (const i of inputs) {
        if (i.operation.type === 'SAMPLE') {
          sampled += i.qtyG;
          lines.push({ kind: 'sample', category: 'SAMPLE', g: i.qtyG.toString() });
        } else if (i.operation.type === 'DISPOSE') {
          // QA dispositions: one child per kind; the child's status names it.
          for (const o of i.operation.outputs)
            lines.push({
              kind: 'output',
              category: `DISPOSE_${o.lot.status}`,
              g: o.qtyG.toString(),
            });
        } else {
          lines.push({ kind: 'output', category: i.operation.type, g: i.qtyG.toString() });
        }
      }
      ledger = {
        inG: (receipt?.receivedG ?? lot.initialQtyG).toString(),
        inKind: receipt ? 'RECEIVED' : 'DECLARED',
        onHandG: lot.qtyG.toString(),
        damagedG: (receipt?.damagedG ?? 0n).toString(),
        sampledG: sampled.toString(),
        lines,
      };
    }

    const orders = await db.testOrder.findMany({
      where: { requestingOrgId: org, sample: { lotId: lot.id } },
      orderBy: { id: 'desc' },
      include: {
        labOrg: { select: { name: true } },
        specVersion: { select: { version: true, spec: { select: { name: true } } } },
        resultSets: {
          orderBy: { version: 'desc' },
          take: 1,
          select: { id: true, status: true, version: true },
        },
      },
    });

    const reviews = await db.qaReview.findMany({
      where: { orgId: org, lotId: lot.id },
      orderBy: { id: 'desc' },
      include: {
        decider: { select: { name: true } },
        allocations: { include: { childLot: { select: { code: true } } } },
      },
    });

    const flag = await db.investigationFlag.findFirst({
      where: { lotId: lot.id, status: 'OPEN' },
      orderBy: { createdAt: 'desc' },
      include: { raisedByOrg: { select: { name: true } }, rootLot: { select: { code: true } } },
    });
    const related = flag
      ? await db.investigationFlag.findMany({
          where: { rootLotId: flag.rootLotId, raisedByOrgId: flag.raisedByOrgId, status: 'OPEN' },
          select: { lot: { select: { holderOrgId: true } } },
        })
      : [];
    const investigation = flag
      ? {
          raisedByOrg: flag.raisedByOrg.name,
          raisedByYou: flag.raisedByOrgId === org,
          since: flag.createdAt.toISOString(),
          reason: flag.reason,
          rootLotCode: flag.rootLot.code,
          lotCount: related.length,
          orgCount: new Set(related.map((r) => r.lot.holderOrgId)).size,
        }
      : null;

    return {
      investigation,
      ledger,
      transfers: transfers.map((t) => ({
        id: t.id,
        code: t.code,
        fromOrg: t.fromOrg.name,
        toOrg: t.toOrg.name,
        dispatchedG: t.dispatchedG.toString(),
        receivedG: t.receivedG?.toString() ?? null,
        damagedG: t.damagedG?.toString() ?? null,
        status: t.status,
        dispatchedAt: t.dispatchedAt.toISOString(),
        receivedAt: t.receivedAt?.toISOString() ?? null,
      })),
      testOrders: orders.map((o) => ({
        id: o.id,
        code: o.code,
        status: o.status,
        labOrg: o.labOrg.name,
        specName: o.specVersion.spec.name,
        specVersion: o.specVersion.version,
        latestResultSet: o.resultSets[0] ?? null,
      })),
      qaReviews: reviews.map((r) => ({
        id: r.id,
        code: r.code,
        status: r.status,
        qtyUnderReviewG: r.qtyUnderReviewG.toString(),
        decidedAt: r.decidedAt?.toISOString() ?? null,
        decisionReason: r.decisionReason,
        deciderName: r.decider?.name ?? null,
        allocations: r.allocations.map((a) => ({
          kind: a.kind,
          g: a.qtyG.toString(),
          childLotCode: a.childLot.code,
        })),
      })),
    };
  },
  copilot: { expose: true },
});

export const lotSummary = defineQuery({
  name: 'lot.summary',
  roles: 'ANY_MEMBER',
  input: z.object({}),
  output: LotSummaryOutput,
  describe: {
    en: 'Totals for the lots your organisation holds: kg on hand, active, in transit, flagged',
    hi: 'आपके संगठन के पास के लॉट का योग: हाथ में किलो, सक्रिय, रास्ते में, चिह्नित',
    mr: 'तुमच्या संस्थेकडील लॉटची बेरीज: हातातील किलो, सक्रिय, वाटेत, चिन्हांकित',
  },
  handler: async (ctx, _input, db) => {
    const held = { holderOrgId: ctx.orgId };
    const [sum, active, inTransit, flagged] = await Promise.all([
      db.lot.aggregate({
        where: { ...held, status: { notIn: ['DRAFT', 'DEPLETED'] } },
        _sum: { qtyG: true },
      }),
      db.lot.count({ where: { ...held, status: 'ACTIVE' } }),
      db.lot.count({ where: { ...held, status: 'IN_TRANSIT' } }),
      db.lot.count({ where: { ...held, recalledAt: null, flags: { some: { status: 'OPEN' } } } }),
    ]);
    return { onHandG: (sum._sum.qtyG ?? 0n).toString(), active, inTransit, flagged };
  },
  copilot: { expose: true },
});
