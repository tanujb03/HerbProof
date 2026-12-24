// mywork.queue (P47, screen 06): role-based sections, each { key, count, items (≤ 5) }, in the
// order of the screen's role table; multi-role users get the union, de-duplicated, ordered by the
// table order of their first role. Items carry data only; the web composes the sentences.
import { z } from 'zod';

import { gramsToKgString, MyWorkDTO } from '@herbproof/shared';

import { defineQuery } from '../../core/command/defineQuery.js';
import { impactRows } from '../lineage/service.js';

import type { Ctx, Db } from '../../core/command/types.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { Role } from '../../generated/prisma/enums.js';

type Item = MyWorkDTO['sections'][number]['items'][number];
interface Section {
  key: string;
  load: (db: Db, ctx: Ctx) => Promise<{ count: number; items: Item[] }>;
}
const TAKE = 5;
const iso = (d: Date) => d.toISOString();

const lotSelect = { material: { select: { botanicalName: true, commonNames: true } } } as const;

/** Screen 06: rows show the common name first and the botanical name (italic) second. */
const named = (m: { botanicalName: string; commonNames: string[] }) => ({
  title: m.commonNames[0] ?? m.botanicalName,
  botanicalName: m.botanicalName,
});

const SECTIONS: Record<string, Section> = {
  draftLots: {
    key: 'draft_lots',
    load: async (db, ctx) => {
      const where = { originOrgId: ctx.orgId, status: 'DRAFT' as const };
      const [count, rows] = await Promise.all([
        db.lot.count({ where }),
        db.lot.findMany({ where, orderBy: { updatedAt: 'desc' }, take: TAKE, include: lotSelect }),
      ]);
      return {
        count,
        items: rows.map((l) => ({
          kind: 'LOT' as const,
          id: l.id,
          code: l.code,
          ...named(l.material),
          subtitle: `${gramsToKgString(l.qtyG)} kg`,
          status: l.status,
          at: iso(l.updatedAt),
          dueAt: null,
          href: `/app/lots/new?draft=${l.id}`,
        })),
      };
    },
  },
  incomingTransfers: {
    key: 'incoming_transfers',
    load: async (db, ctx) => {
      const where = { toOrgId: ctx.orgId, status: 'DISPATCHED' as const };
      const [count, rows] = await Promise.all([
        db.transfer.count({ where }),
        db.transfer.findMany({
          where,
          orderBy: { id: 'desc' },
          take: TAKE,
          include: { fromOrg: { select: { name: true } }, lot: { include: lotSelect } },
        }),
      ]);
      return {
        count,
        items: rows.map((t) => ({
          kind: 'TRANSFER' as const,
          id: t.id,
          code: t.code,
          ...named(t.lot.material),
          subtitle: t.fromOrg.name,
          status: t.status,
          at: iso(t.dispatchedAt),
          dueAt: null,
          href: `/app/transfers/${t.id}`,
        })),
      };
    },
  },
  recentlySubmitted: {
    key: 'recently_submitted',
    load: async (db, ctx) => {
      const where = {
        originOrgId: ctx.orgId,
        submittedAt: { gte: new Date(Date.now() - 7 * 86_400_000) },
      };
      const [count, rows] = await Promise.all([
        db.lot.count({ where }),
        db.lot.findMany({
          where,
          orderBy: { submittedAt: 'desc' },
          take: TAKE,
          include: lotSelect,
        }),
      ]);
      return {
        count,
        items: rows.map((l) => ({
          kind: 'LOT' as const,
          id: l.id,
          code: l.code,
          ...named(l.material),
          subtitle: `${gramsToKgString(l.qtyG)} kg`,
          status: l.status,
          at: iso(l.submittedAt ?? l.updatedAt),
          dueAt: null,
          href: `/app/lots/${l.code ?? l.id}`,
        })),
      };
    },
  },
  readyToProcess: {
    key: 'lots_ready_to_process',
    load: async (db, ctx) => {
      const where = {
        holderOrgId: ctx.orgId,
        status: 'ACTIVE' as const,
        recalledAt: null,
        qtyG: { gt: 0n },
      };
      const [count, rows] = await Promise.all([
        db.lot.count({ where }),
        db.lot.findMany({ where, orderBy: { updatedAt: 'desc' }, take: TAKE, include: lotSelect }),
      ]);
      return {
        count,
        items: rows.map((l) => ({
          kind: 'LOT' as const,
          id: l.id,
          code: l.code,
          ...named(l.material),
          subtitle: `${gramsToKgString(l.qtyG)} kg`,
          status: l.status,
          at: iso(l.updatedAt),
          dueAt: null,
          href: `/app/lots/${l.code ?? l.id}`,
        })),
      };
    },
  },
  samplesToSend: {
    key: 'samples_to_send',
    load: async (db, ctx) => {
      const where = { status: 'CREATED' as const, operation: { orgId: ctx.orgId } };
      const [count, rows] = await Promise.all([
        db.sample.count({ where }),
        db.sample.findMany({
          where,
          orderBy: { id: 'desc' },
          take: TAKE,
          include: { lot: { include: lotSelect } },
        }),
      ]);
      return {
        count,
        items: rows.map((s) => ({
          kind: 'SAMPLE' as const,
          id: s.id,
          code: s.code,
          ...named(s.lot.material),
          subtitle: `${gramsToKgString(s.qtyG)} kg · ${s.lot.code ?? ''}`,
          status: s.status,
          at: iso(s.takenAt),
          dueAt: null,
          href: `/app/samples?sample=${s.id}`,
        })),
      };
    },
  },
  ordersAwaitingLab: {
    key: 'orders_awaiting_lab',
    load: async (db, ctx) =>
      orders(
        db,
        {
          requestingOrgId: ctx.orgId,
          status: { in: ['REQUESTED', 'ACCEPTED', 'IN_PROGRESS', 'SUBMITTED'] },
        },
        'lab',
      ),
  },
  labNew: {
    key: 'lab_new_orders',
    load: async (db, ctx) => orders(db, { labOrgId: ctx.orgId, status: 'REQUESTED' }, 'requester'),
  },
  labInProgress: {
    key: 'lab_in_progress',
    load: async (db, ctx) =>
      orders(
        db,
        {
          labOrgId: ctx.orgId,
          status: { in: ['ACCEPTED', 'IN_PROGRESS'] },
          resultSets: { none: { status: 'RETURNED' } },
        },
        'requester',
      ),
  },
  labReturnedToMe: {
    key: 'lab_returned_to_me',
    load: async (db, ctx) =>
      resultSets(db, {
        status: 'RETURNED',
        submittedBy: ctx.user.id,
        testOrder: { labOrgId: ctx.orgId },
      }),
  },
  awaitingSignature: {
    key: 'awaiting_my_signature',
    // R4: never sets this user submitted.
    load: async (db, ctx) =>
      resultSets(db, {
        status: 'SUBMITTED',
        testOrder: { labOrgId: ctx.orgId },
        NOT: { submittedBy: ctx.user.id },
      }),
  },
  amendments: {
    key: 'amendments_in_progress',
    load: async (db, ctx) =>
      resultSets(db, {
        amendsResultSetId: { not: null },
        status: { in: ['DRAFT', 'SUBMITTED', 'RETURNED'] },
        testOrder: { labOrgId: ctx.orgId },
      }),
  },
  qaOpen: {
    key: 'qa_reviews_open',
    load: async (db, ctx) => {
      const where = { orgId: ctx.orgId, status: 'OPEN' as const };
      const [count, rows] = await Promise.all([
        db.qaReview.count({ where }),
        db.qaReview.findMany({
          where,
          orderBy: { id: 'desc' },
          take: TAKE,
          include: { lot: { include: lotSelect } },
        }),
      ]);
      return {
        count,
        items: rows.map((r) => ({
          kind: 'QA_REVIEW' as const,
          id: r.id,
          code: r.code,
          ...named(r.lot.material),
          subtitle: `${r.lot.code ?? ''} · ${gramsToKgString(r.qtyUnderReviewG)} kg`,
          status: r.status,
          at: iso(r.lot.updatedAt),
          dueAt: null,
          href: `/app/qa/reviews/${r.id}`,
        })),
      };
    },
  },
  signedWithoutReview: {
    key: 'signed_results_without_review',
    load: async (db, ctx) => {
      const where = {
        holderOrgId: ctx.orgId,
        status: 'ACTIVE' as const,
        recalledAt: null,
        samples: { some: { testOrders: { some: { status: 'SIGNED' as const } } } },
        qaReviews: { none: { orgId: ctx.orgId } },
      };
      const [count, rows] = await Promise.all([
        db.lot.count({ where }),
        db.lot.findMany({ where, orderBy: { updatedAt: 'desc' }, take: TAKE, include: lotSelect }),
      ]);
      return {
        count,
        items: rows.map((l) => ({
          kind: 'LOT' as const,
          id: l.id,
          code: l.code,
          ...named(l.material),
          subtitle: `${gramsToKgString(l.qtyG)} kg`,
          status: l.status,
          at: iso(l.updatedAt),
          dueAt: null,
          href: `/app/lots/${l.code ?? l.id}?tab=lab`,
        })),
      };
    },
  },
  openInvestigations: {
    key: 'open_investigations',
    load: async (db, ctx) => {
      const where = { status: 'OPEN' as const, lot: { holderOrgId: ctx.orgId } };
      const [count, rows] = await Promise.all([
        db.investigationFlag.count({ where }),
        db.investigationFlag.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          take: TAKE,
          include: {
            lot: { select: { code: true } },
            rootLot: { select: { code: true } },
            raisedByOrg: { select: { name: true } },
          },
        }),
      ]);
      return {
        count,
        items: rows.map((f) => ({
          kind: 'FLAG' as const,
          id: f.id,
          code: f.lot.code,
          title: f.reason,
          subtitle: f.raisedByOrg.name,
          status: f.status,
          at: iso(f.createdAt),
          dueAt: null,
          href: `/app/trace/${f.rootLot.code ?? f.rootLotId}`,
        })),
      };
    },
  },
  affectedOwnStock: {
    key: 'affected_own_stock',
    // Lots this org holds that share the ancestry of an investigation it raised. They aren't
    // flagged (flags are for other holders), but they are affected: "affected — own stock".
    load: async (db, ctx) => {
      const roots = await db.investigationFlag.findMany({
        where: { raisedByOrgId: ctx.orgId, status: 'OPEN' },
        distinct: ['rootLotId'],
        select: { rootLotId: true, rootLot: { select: { code: true } } },
      });
      const rootOf = new Map<string, string>();
      for (const r of roots) {
        for (const row of await impactRows(db, r.rootLotId)) {
          if (
            row.holder_org_id === ctx.orgId &&
            row.recalled_at === null &&
            row.status !== 'DEPLETED' &&
            !rootOf.has(row.id)
          ) {
            rootOf.set(row.id, r.rootLot.code ?? r.rootLotId);
          }
        }
      }
      const rows = await db.lot.findMany({
        where: { id: { in: [...rootOf.keys()] } },
        orderBy: { updatedAt: 'desc' },
        include: lotSelect,
      });
      return {
        count: rows.length,
        items: rows.slice(0, TAKE).map((l) => ({
          kind: 'LOT' as const,
          id: l.id,
          code: l.code,
          ...named(l.material),
          subtitle: `${gramsToKgString(l.qtyG)} kg · ${rootOf.get(l.id) ?? ''}`,
          status: l.status,
          at: iso(l.updatedAt),
          dueAt: null,
          href: `/app/lots/${l.code ?? l.id}`,
        })),
      };
    },
  },
  quarantined: {
    key: 'quarantined_lots',
    load: async (db, ctx) => {
      const where = { holderOrgId: ctx.orgId, status: 'QUARANTINED' as const, recalledAt: null };
      const [count, rows] = await Promise.all([
        db.lot.count({ where }),
        db.lot.findMany({ where, orderBy: { updatedAt: 'desc' }, take: TAKE, include: lotSelect }),
      ]);
      return {
        count,
        items: rows.map((l) => ({
          kind: 'LOT' as const,
          id: l.id,
          code: l.code,
          ...named(l.material),
          subtitle: `${gramsToKgString(l.qtyG)} kg`,
          status: l.status,
          at: iso(l.updatedAt),
          dueAt: null,
          href: `/app/lots/${l.code ?? l.id}`,
        })),
      };
    },
  },
  pendingInvites: {
    key: 'pending_invites',
    load: async (db, ctx) => {
      const where = { orgId: ctx.orgId, acceptedAt: null, expiresAt: { gt: new Date() } };
      const [count, rows] = await Promise.all([
        db.invite.count({ where }),
        db.invite.findMany({ where, orderBy: { id: 'desc' }, take: TAKE }),
      ]);
      return {
        count,
        items: rows.map((i) => ({
          kind: 'INVITE' as const,
          id: i.id,
          code: null,
          title: i.roles.join(', '),
          subtitle: i.email,
          status: 'PENDING',
          at: iso(new Date(i.expiresAt.getTime() - 7 * 86_400_000)),
          dueAt: iso(i.expiresAt),
          href: '/app/settings/members',
        })),
      };
    },
  },
  partnerRequests: {
    key: 'partner_requests',
    load: async (db, ctx) => {
      const where = {
        status: 'PENDING' as const,
        OR: [{ orgAId: ctx.orgId }, { orgBId: ctx.orgId }],
        NOT: { requestedByOrg: ctx.orgId },
      };
      const [count, rows] = await Promise.all([
        db.partnerLink.count({ where }),
        db.partnerLink.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          take: TAKE,
          include: { requester: { select: { name: true } } },
        }),
      ]);
      return {
        count,
        items: rows.map((p) => ({
          kind: 'PARTNER' as const,
          id: p.id,
          code: null,
          title: p.requester.name,
          subtitle: null,
          status: p.status,
          at: iso(p.createdAt),
          dueAt: null,
          href: '/app/settings/partners',
        })),
      };
    },
  },
  specsInDraft: {
    key: 'specs_in_draft',
    load: async (db, ctx) => {
      const where = { status: 'DRAFT' as const, spec: { orgId: ctx.orgId } };
      const [count, rows] = await Promise.all([
        db.specVersion.count({ where }),
        db.specVersion.findMany({
          where,
          orderBy: { id: 'desc' },
          take: TAKE,
          include: { spec: { select: { name: true } } },
        }),
      ]);
      return {
        count,
        items: rows.map((v) => ({
          kind: 'SPEC_VERSION' as const,
          id: v.id,
          code: null,
          title: v.spec.name,
          subtitle: `v${String(v.version)}`,
          status: v.status,
          at: iso(v.approvedAt ?? new Date(0)),
          dueAt: null,
          href: `/app/catalog/specs/${v.specId}`,
        })),
      };
    },
  },
};

async function orders(db: Db, where: Prisma.TestOrderWhereInput, other: 'lab' | 'requester') {
  const [count, rows] = await Promise.all([
    db.testOrder.count({ where }),
    db.testOrder.findMany({
      where,
      orderBy: { id: 'desc' },
      take: TAKE,
      include: {
        sample: { include: { lot: { include: lotSelect } } },
        labOrg: { select: { name: true } },
        requestingOrg: { select: { name: true } },
      },
    }),
  ]);
  return {
    count,
    items: rows.map((o) => ({
      kind: 'TEST_ORDER' as const,
      id: o.id,
      code: o.code,
      ...named(o.sample.lot.material),
      subtitle: other === 'lab' ? o.labOrg.name : o.requestingOrg.name,
      status: o.status,
      at: iso(o.sample.takenAt),
      dueAt: null,
      href: `/app/lab/orders/${o.code}`,
    })),
  };
}

async function resultSets(db: Db, where: Prisma.ResultSetWhereInput) {
  const [count, rows] = await Promise.all([
    db.resultSet.count({ where }),
    db.resultSet.findMany({
      where,
      orderBy: { id: 'desc' },
      take: TAKE,
      include: {
        testOrder: { select: { code: true, sample: { select: { lot: { include: lotSelect } } } } },
      },
    }),
  ]);
  return {
    count,
    items: rows.map((r) => ({
      kind: 'RESULT_SET' as const,
      id: r.id,
      code: r.testOrder.code,
      ...named(r.testOrder.sample.lot.material),
      subtitle: `v${String(r.version)}`,
      status: r.status,
      at: iso(r.submittedAt ?? r.signedAt ?? new Date(0)),
      dueAt: null,
      href:
        r.status === 'SUBMITTED'
          ? `/app/lab/signoff/${r.testOrder.code}`
          : `/app/lab/orders/${r.testOrder.code}`,
    })),
  };
}

/** Screen 06's role table, in order. */
const BY_ROLE: Record<Role, Section[]> = {
  COLLECTOR: [SECTIONS.draftLots, SECTIONS.incomingTransfers, SECTIONS.recentlySubmitted],
  PROCESSOR: [
    SECTIONS.incomingTransfers,
    SECTIONS.readyToProcess,
    SECTIONS.samplesToSend,
    SECTIONS.ordersAwaitingLab,
  ],
  LAB_TECH: [SECTIONS.labNew, SECTIONS.labInProgress, SECTIONS.labReturnedToMe],
  LAB_SIGNATORY: [SECTIONS.awaitingSignature, SECTIONS.amendments],
  QA_MANAGER: [
    SECTIONS.qaOpen,
    SECTIONS.signedWithoutReview,
    SECTIONS.openInvestigations,
    SECTIONS.affectedOwnStock,
    SECTIONS.quarantined,
  ],
  ORG_ADMIN: [SECTIONS.pendingInvites, SECTIONS.partnerRequests, SECTIONS.specsInDraft],
} as Record<Role, Section[]>;
const ROLE_ORDER: Role[] = [
  'COLLECTOR',
  'PROCESSOR',
  'LAB_TECH',
  'LAB_SIGNATORY',
  'QA_MANAGER',
  'ORG_ADMIN',
];

export function sectionKeysFor(roles: readonly Role[]): string[] {
  const keys: string[] = [];
  for (const role of ROLE_ORDER.filter((r) => roles.includes(r))) {
    for (const s of BY_ROLE[role]) if (!keys.includes(s.key)) keys.push(s.key);
  }
  return keys;
}

export const myworkQueue = defineQuery({
  name: 'mywork.queue',
  roles: 'ANY_MEMBER',
  input: z.object({}),
  output: MyWorkDTO,
  describe: {
    en: 'Show what needs you today, by your roles',
    hi: 'आज आपके लिए क्या ज़रूरी है, आपकी भूमिकाओं के अनुसार',
    mr: 'आज तुमच्यासाठी काय करायचे आहे, तुमच्या भूमिकांनुसार',
  },
  handler: async (ctx, _input, db) => {
    const all = Object.values(SECTIONS);
    const wanted = sectionKeysFor(ctx.roles as Role[])
      .map((k) => all.find((s) => s.key === k))
      .filter((s): s is Section => s !== undefined);
    const sections = await Promise.all(
      wanted.map(async (s) => ({ key: s.key, ...(await s.load(db, ctx)) })),
    );
    // Banner: any OPEN flag on a lot this org holds (newest shown).
    const flagWhere = { status: 'OPEN' as const, lot: { holderOrgId: ctx.orgId } };
    const [flagCount, latest] = await Promise.all([
      db.investigationFlag.count({ where: flagWhere }),
      db.investigationFlag.findFirst({
        where: flagWhere,
        orderBy: { createdAt: 'desc' },
        include: {
          lot: { select: { code: true } },
          rootLot: { select: { code: true } },
          raisedByOrg: { select: { name: true } },
        },
      }),
    ]);
    return {
      sections,
      investigationBanner: latest
        ? {
            count: flagCount,
            lotCode: latest.lot.code,
            raisedByOrgName: latest.raisedByOrg.name,
            since: latest.createdAt.toISOString(),
            href: `/app/trace/${latest.rootLot.code ?? latest.rootLotId}`,
          }
        : null,
    };
  },
});
