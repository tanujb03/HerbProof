// The QA queue (screen 19, P69): lots with signed results that nobody has reviewed yet, then the
// org's reviews (open first, then decided), each with its overall verdict on the pinned spec (R9),
// and whether the viewer created the lot (R13: they may look, not decide).
import { gramsToKgString, type QaQueueRow } from '@herbproof/shared';

import { testOrderInclude, toTestOrderDTO } from '../lab/dto.js';
import { evaluate } from '../lab/evaluator.js';
import { istMonthStart } from '../lab/queries.js';
import { resultSetInclude, toResultSetDTO } from '../lab/resultSets.js';
import { creatorsOf } from '../lineage/service.js';

import { signedSetFor } from './dossier.js';

import type { Ctx, Db } from '../../core/command/types.js';
import type { Prisma } from '../../generated/prisma/client.js';

const qty = (g: bigint) => ({ qtyG: g.toString(), qtyKg: gramsToKgString(g) });

const lotSelect = {
  id: true,
  code: true,
  status: true,
  qtyG: true,
  material: { select: { botanicalName: true, plantPart: true, commonNames: true } },
} satisfies Prisma.LotSelect;
type LotRow = Prisma.LotGetPayload<{ select: typeof lotSelect }>;

const toLot = (l: LotRow) => ({
  id: l.id,
  code: l.code,
  commonName: l.material.commonNames[0] ?? null,
  botanicalName: l.material.botanicalName,
  plantPart: l.material.plantPart,
  status: l.status,
});

const orderInclude = {
  ...testOrderInclude,
  resultSets: {
    where: { status: 'SIGNED' },
    orderBy: { version: 'desc' },
    take: 1,
    include: resultSetInclude,
  },
} satisfies Prisma.TestOrderInclude;
type OrderRow = Prisma.TestOrderGetPayload<{ include: typeof orderInclude }>;

/** Overall verdict of a signed set on its order's pinned spec version. */
function verdictOf(order: OrderRow, orgId: string) {
  const rs = order.resultSets[0];
  if (!rs) return null;
  const spec = toTestOrderDTO(order, orgId).spec;
  return evaluate(
    { specVersionId: spec.id, version: spec.version, parameters: spec.parameters },
    toResultSetDTO(rs, orgId).results,
  ).overall;
}

/** Signed results on an ACTIVE lot this org holds, requested by this org, with no open review. */
async function awaiting(db: Db, ctx: Ctx): Promise<QaQueueRow[]> {
  const orgId = ctx.orgId;
  const orders = await db.testOrder.findMany({
    where: {
      requestingOrgId: orgId,
      resultSets: { some: { status: 'SIGNED' } },
      sample: { lot: { holderOrgId: orgId, status: 'ACTIVE', recalledAt: null } },
    },
    orderBy: { id: 'desc' },
    take: 200,
    include: orderInclude,
  });
  const lotIds = [...new Set(orders.map((o) => o.sample.lot.id))];
  const [lots, reviews] = await Promise.all([
    db.lot.findMany({ where: { id: { in: lotIds } }, select: lotSelect }),
    db.qaReview.findMany({
      where: { lotId: { in: lotIds }, status: { in: ['OPEN', 'DECIDED'] } },
      select: { lotId: true, status: true, decidedAt: true },
    }),
  ]);
  const byId = new Map(lots.map((l) => [l.id, l]));
  const reviewing = new Set(reviews.filter((r) => r.status === 'OPEN').map((r) => r.lotId));
  /** The latest decision on each lot: results signed before it were already judged. */
  const decidedAt = new Map<string, number>();
  for (const r of reviews)
    if (r.status === 'DECIDED' && r.decidedAt)
      decidedAt.set(r.lotId, Math.max(decidedAt.get(r.lotId) ?? 0, r.decidedAt.getTime()));
  // One row per lot: its newest signed result set (orders come newest first). A lot is a single
  // quantity, so it is awaiting once, whatever number of specs it was tested against.
  const seen = new Set<string>();
  const rows: QaQueueRow[] = [];
  for (const o of orders) {
    const lot = byId.get(o.sample.lot.id);
    const rs = o.resultSets[0];
    const key = `lot:${o.sample.lot.id}:${o.specVersionId}`;
    if (!lot || !rs || reviewing.has(lot.id) || seen.has(lot.id)) continue;
    seen.add(lot.id);
    const decided = decidedAt.get(lot.id);
    if (decided !== undefined && (rs.signedAt?.getTime() ?? 0) <= decided) continue;
    rows.push({
      key,
      state: 'AWAITING',
      review: null,
      lot: toLot(lot),
      kind: 'DISPOSITION',
      qtyUnderReview: qty(lot.qtyG),
      verdict: verdictOf(o, orgId),
      specVersion: {
        id: o.specVersion.id,
        version: o.specVersion.version,
        specName: o.specVersion.spec.name,
      },
      testOrder: { code: o.code, labName: o.labOrg.name },
      signedAt: rs.signedAt?.toISOString() ?? null,
      decidedAt: null,
      outcome: [],
      viewerIsCreator: (await creatorsOf(db, lot.id)).has(ctx.user.id),
    });
  }
  return rows.sort((a, b) => (b.signedAt ?? '').localeCompare(a.signedAt ?? ''));
}

const reviewInclude = {
  lot: { select: lotSelect },
  specVersion: { select: { id: true, version: true, spec: { select: { name: true } } } },
  allocations: { orderBy: { kind: 'asc' }, select: { kind: true, qtyG: true } },
} satisfies Prisma.QaReviewInclude;
type ReviewRow = Prisma.QaReviewGetPayload<{ include: typeof reviewInclude }>;

async function reviewRow(db: Db, ctx: Ctx, r: ReviewRow): Promise<QaQueueRow> {
  const orgId = ctx.orgId;
  const rs = await signedSetFor(db, r.lotId, r.specVersionId);
  const order = rs
    ? await db.testOrder.findUnique({ where: { id: rs.testOrderId }, include: orderInclude })
    : null;
  const quarantine =
    r.allocations.length === 0 && (r.status !== 'OPEN' || r.lot.status === 'QUARANTINED');
  return {
    key: r.id,
    state: r.status,
    review: { id: r.id, code: r.code, rowVersion: r.rowVersion },
    lot: toLot(r.lot),
    kind: quarantine ? 'QUARANTINE' : 'DISPOSITION',
    qtyUnderReview: qty(r.qtyUnderReviewG),
    verdict: order ? verdictOf(order, orgId) : null,
    specVersion: {
      id: r.specVersion.id,
      version: r.specVersion.version,
      specName: r.specVersion.spec.name,
    },
    testOrder: order ? { code: order.code, labName: order.labOrg.name } : null,
    signedAt: rs?.signedAt?.toISOString() ?? null,
    decidedAt: r.decidedAt?.toISOString() ?? null,
    outcome: r.allocations.map((a) => ({ kind: a.kind, ...qty(a.qtyG) })),
    viewerIsCreator: (await creatorsOf(db, r.lotId)).has(ctx.user.id),
  };
}

const reviewWhere = (
  orgId: string,
  tab: 'all' | 'open' | 'decided',
): Prisma.QaReviewWhereInput => ({
  orgId,
  ...(tab === 'open' && { status: 'OPEN' }),
  ...(tab === 'decided' && { status: { in: ['DECIDED', 'CANCELLED'] } }),
});

export async function qaQueue(
  db: Db,
  ctx: Ctx,
  input: {
    tab: 'all' | 'awaiting' | 'open' | 'decided';
    cursor?: string | undefined;
    limit: number;
  },
) {
  const orgId = ctx.orgId;
  const offset = Number(input.cursor ?? '0');
  const pending = input.tab === 'all' || input.tab === 'awaiting' ? await awaiting(db, ctx) : [];
  const where = input.tab === 'awaiting' ? null : reviewWhere(orgId, input.tab);
  const reviewCount = where ? await db.qaReview.count({ where }) : 0;
  const total = pending.length + reviewCount;

  const fromPending = pending.slice(offset, offset + input.limit);
  const need = input.limit - fromPending.length;
  const reviewSkip = Math.max(0, offset - pending.length);
  const reviews =
    where && need > 0
      ? await db.qaReview.findMany({
          where,
          // OPEN first (enum order OPEN < DECIDED < CANCELLED), newest first within each.
          orderBy: [{ status: 'asc' }, { id: 'desc' }],
          skip: reviewSkip,
          take: need,
          include: reviewInclude,
        })
      : [];
  const items = [...fromPending];
  for (const r of reviews) items.push(await reviewRow(db, ctx, r));
  const next = offset + items.length;
  return { items, nextCursor: next < total ? String(next) : null, total };
}

export async function qaSummary(db: Db, ctx: Ctx) {
  const orgId = ctx.orgId;
  const [pending, openReviews, decided, decidedThisMonth] = await Promise.all([
    awaiting(db, ctx),
    db.qaReview.findMany({ where: { orgId, status: 'OPEN' }, include: reviewInclude }),
    db.qaReview.count({ where: reviewWhere(orgId, 'decided') }),
    db.qaReview.count({
      where: { orgId, status: 'DECIDED', decidedAt: { gte: istMonthStart() } },
    }),
  ]);
  const open: QaQueueRow[] = [];
  for (const r of openReviews) open.push(await reviewRow(db, ctx, r));
  const all = [...pending, ...open];
  return {
    awaiting: pending.length,
    open: open.length,
    decided,
    decidedThisMonth,
    failing: all.filter((r) => r.verdict === 'FAIL').length,
    pending: qty(all.reduce((a, r) => a + BigInt(r.qtyUnderReview.qtyG), 0n)),
  };
}
