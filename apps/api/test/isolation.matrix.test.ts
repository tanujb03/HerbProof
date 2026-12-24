// Tenant-isolation matrix (SDD §11 R12, R15; P32). Orgs A, B, C: A–B partners, C unrelated, I holds
// an investigation flag on one of A's lots. For EVERY registry entry: what can C see and do with A's
// records? Nothing (403/404), and no foreign id or code appears in any response. The test fails if
// a registry entry has no matrix entry.
import { v7 as uuidv7 } from 'uuid';
import { beforeAll, describe, expect, it } from 'vitest';

import '../src/modules/index.js';
import { orderedPair } from '../src/core/authz/policies.js';
import { ALL_ROLES } from '../src/core/authz/roles.js';
import { listCommands, listQueries } from '../src/core/command/registry.js';
import { runCommand, runQuery } from '../src/core/command/runner.js';
import { AppError } from '../src/core/errors/AppError.js';
import { prisma } from '../src/db/prisma.js';

import { errorBody, expectNoLeak } from './helpers/noLeak.js';

import type { Ctx } from '../src/core/command/types.js';

interface Actor {
  orgId: string;
  userId: string;
  slug: string;
}

interface Fixtures {
  a: Actor;
  aMember: string;
  b: Actor;
  c: Actor;
  inv: Actor;
  materialId: string;
  specId: string;
  draftVersionId: string;
  siteId: string;
  draftLotId: string;
  lot1: { id: string; code: string };
  lot3: { id: string; code: string };
  shipped: { id: string; code: string };
  transfer: { id: string; code: string };
  evidenceId: string;
  linkId: string;
  inviteToken: string;
  lab: Actor;
  approvedVersionId: string;
  sampleId: string;
  testOrderId: string;
  resultSetId: string;
  reviewId: string;
  aFlagId: string;
  aNotificationId: string;
}

let fx: Fixtures;
/** Everything of A's that must never appear in C's responses. */
let foreign: string[];

const PNG = () => {
  const b = Buffer.alloc(256, 0x11);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b);
  return new Uint8Array(b);
};

async function actor(name: string): Promise<Actor> {
  const userId = uuidv7();
  await prisma.user.create({
    data: { id: userId, name: `${name} user`, email: `m-${userId}@test.local` },
  });
  const orgId = uuidv7();
  const slug = `iso-${name.toLowerCase()}-${orgId.slice(-8)}`;
  await prisma.organization.create({
    data: {
      id: orgId,
      slug,
      name: `${name} Org ${orgId.slice(-4)}`,
      kinds: ['PROCESSOR'],
      createdBy: userId,
    },
  });
  await prisma.membership.create({ data: { id: uuidv7(), orgId, userId, roles: [...ALL_ROLES] } });
  return { orgId, userId, slug };
}

const ctxOf = (x: Actor): Ctx => ({
  requestId: uuidv7(),
  user: { id: x.userId, name: 'M', locale: 'en' },
  orgId: x.orgId,
  roles: [...ALL_ROLES], // every role: a refusal must come from the record rules, not the role check
  isSandbox: false,
  via: 'UI',
});

async function makeLot(x: Actor, over: Record<string, unknown> = {}) {
  return prisma.lot.create({
    data: {
      id: uuidv7(),
      code: `LOT-ISO-${uuidv7().slice(-8)}`,
      holderOrgId: x.orgId,
      originOrgId: x.orgId,
      materialId: fx.materialId,
      siteId: fx.siteId,
      form: 'DRIED_WHOLE',
      qtyG: 20_000n,
      initialQtyG: 20_000n,
      status: 'ACTIVE',
      originType: 'SOURCE',
      declaredBy: x.userId,
      collectorNames: ['Sita Bai'],
      notes: 'A-internal note',
      ...over,
    },
  });
}

/** A's state that no other org may change (R15). */
async function snapshotA(): Promise<string> {
  const org = fx.a.orgId;
  const [
    lots,
    specs,
    versions,
    sites,
    members,
    transfers,
    evidence,
    amendments,
    ops,
    lab,
    reads,
    passports,
    flags,
    reviews,
  ] = await Promise.all([
    prisma.lot.findMany({
      where: { OR: [{ holderOrgId: org }, { originOrgId: org }] },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        qtyG: true,
        status: true,
        holderOrgId: true,
        rowVersion: true,
        recalledAt: true,
        siteId: true,
        notes: true,
      },
    }),
    prisma.spec.findMany({ where: { orgId: org }, orderBy: { id: 'asc' } }),
    prisma.specVersion.findMany({
      where: { spec: { orgId: org } },
      orderBy: { id: 'asc' },
      select: { id: true, status: true, rowVersion: true },
    }),
    prisma.site.findMany({ where: { orgId: org }, orderBy: { id: 'asc' } }),
    prisma.membership.findMany({
      where: { orgId: org },
      orderBy: { id: 'asc' },
      select: { userId: true, roles: true, status: true },
    }),
    prisma.transfer.findMany({
      where: { OR: [{ fromOrgId: org }, { toOrgId: org }] },
      orderBy: { id: 'asc' },
      select: { id: true, status: true, receivedG: true },
    }),
    prisma.evidence.findMany({
      where: {
        OR: [
          { orgId: org },
          { linkedId: { in: [fx.lot1.id, fx.lot3.id, fx.shipped.id, fx.draftLotId] } },
        ],
      },
      orderBy: { id: 'asc' },
      select: { id: true },
    }),
    prisma.lotAmendment.count({ where: { lot: { originOrgId: org } } }),
    prisma.operation.count({ where: { orgId: org } }),
    prisma.testOrder.findMany({
      where: { requestingOrgId: org },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        status: true,
        sample: { select: { status: true } },
        resultSets: { select: { status: true, rowVersion: true } },
      },
    }),
    prisma.notificationRead.count({ where: { notification: { orgId: org } } }),
    prisma.passport.findMany({
      where: { lot: { holderOrgId: org } },
      select: { id: true, revokedAt: true },
    }),
    prisma.investigationFlag.findMany({
      where: { OR: [{ raisedByOrgId: org }, { lot: { holderOrgId: org } }] },
      orderBy: { id: 'asc' },
      select: { id: true, status: true },
    }),
    prisma.qaReview.findMany({
      where: { orgId: org },
      orderBy: { id: 'asc' },
      select: { id: true, status: true, rowVersion: true },
    }),
  ]);
  const org_ = await prisma.organization.findUniqueOrThrow({
    where: { id: org },
    select: { name: true, kinds: true },
  });
  return JSON.stringify(
    {
      lots,
      specs,
      versions,
      sites,
      members,
      transfers,
      evidence,
      amendments,
      ops,
      lab,
      reads,
      passports,
      flags,
      reviews,
      org_,
    },
    (_k, v: unknown) => (typeof v === 'bigint' ? v.toString() : v),
  );
}

// ── The matrix ───────────────────────────────────────────────────────────────────────────────
// deny:  C points the entry at A's records → E_NOT_FOUND / E_FORBIDDEN.
// own:   the entry only works inside the caller's own org (or the global catalog / their own user);
//        it may succeed, but its response must not contain anything of A's.
// `investigatorReads`: the flag-raising org may run this read on the flagged lot (R15: read-only).
type Entry =
  | { kind: 'deny'; input: (f: Fixtures) => unknown; investigatorReads?: boolean }
  | {
      kind: 'own';
      why: string;
      input: (f: Fixtures) => unknown;
      /** Values of A's this entry may show by design (e.g. a partner's public org identity). */
      mayShow?: (f: Fixtures) => string[];
    };

const deny = (input: (f: Fixtures) => unknown, investigatorReads = false): Entry => ({
  kind: 'deny',
  input,
  investigatorReads,
});
const own = (
  why: string,
  input: (f: Fixtures) => unknown = () => ({}),
  mayShow?: (f: Fixtures) => string[],
): Entry => ({ kind: 'own', why, input, ...(mayShow && { mayShow }) });
/** An org's public identity (id, slug, name) is shown to an org that asks to partner with it. */
const partnerIdentity = (f: Fixtures) => [f.a.orgId, f.a.slug];

const MATRIX: Record<string, Entry> = {
  // Identity and organisation
  me: own('the caller’s own user and memberships'),
  'org.create': own('creates a new org owned by the caller', () => ({
    name: 'C side org',
    kinds: ['PROCESSOR'],
  })),
  'org.update': own('updates the active org only (no org id in the input)', () => ({
    name: 'C renamed',
  })),
  'org.members': own('lists the active org’s members only'),
  'member.invite': own('invites into the active org only', () => ({ roles: ['COLLECTOR'] })),
  'invite.accept': deny((f) => ({ token: f.inviteToken.split('').reverse().join('') })),
  'member.updateRoles': deny((f) => ({ userId: f.aMember, roles: ['COLLECTOR'] })),
  'member.suspend': deny((f) => ({ userId: f.aMember })),
  'partner.list': own(
    'lists links of the active org only (incl. its own request to A)',
    undefined,
    partnerIdentity,
  ),
  'partner.request': own(
    'the designed cross-org handshake: a PENDING request that changes nothing of A’s until A accepts',
    (f) => ({ orgSlug: f.a.slug }),
    partnerIdentity,
  ),
  'partner.respond': deny((f) => ({ linkId: f.linkId, accept: false })),
  'partner.revoke': deny((f) => ({ linkId: f.linkId })),
  // Catalog (materials are global by design, SDD §9.2; specs belong to an org)
  'material.create': own('global catalog', () => ({
    botanicalName: `Isolatia ${uuidv7()
      .replace(/[^a-f]/g, '')
      .slice(0, 8)}`,
    plantPart: 'ROOT',
  })),
  'material.search': own('global catalog', () => ({ q: 'Isolatia' })),
  'material.usage': own('counts the active org’s lots per material'),
  'audit.list': own(
    'lists the active org’s own audit events (incl. its own partnership request to A)',
    undefined,
    partnerIdentity,
  ),
  'evidence.list': own('lists the active org’s own files only', (f) => ({
    linkedType: 'LOT',
    linkedId: f.lot1.id,
  })),
  'catalog.seedDefaults': own('global materials + a spec in the active org only', () => ({
    materials: ['amla'],
    specTemplate: true,
  })),
  'spec.create': own('creates a spec in the active org', (f) => ({
    materialId: f.materialId,
    form: 'POWDER',
    name: 'C spec',
  })),
  'spec.list': own('lists the active org’s specs'),
  'spec.get': deny((f) => ({ specId: f.specId })),
  'spec.compare': deny((f) => ({ versionA: f.draftVersionId, versionB: f.draftVersionId })),
  'specVersion.createDraft': deny((f) => ({ specId: f.specId })),
  'specVersion.updateDraft': deny((f) => ({
    specVersionId: f.draftVersionId,
    expectedRowVersion: 1,
    parameters: [],
  })),
  'specVersion.approve': deny((f) => ({ specVersionId: f.draftVersionId })),
  'specVersion.retire': deny((f) => ({ specVersionId: f.draftVersionId })),
  // Sites
  'site.create': own('creates a site in the active org', () => ({
    name: 'C field',
    type: 'WILD',
    district: 'Pune',
    state: 'Maharashtra',
  })),
  'site.list': own('lists the active org’s sites'),
  'site.update': deny((f) => ({ siteId: f.siteId, name: 'hijacked' })),
  // Lots
  'lot.createDraft': deny((f) => ({
    materialId: f.materialId,
    form: 'FRESH',
    qtyKg: '1',
    siteId: f.siteId,
  })),
  'lot.updateDraft': deny((f) => ({ lotId: f.draftLotId, expectedRowVersion: 1, qtyKg: '2' })),
  'lot.discardDraft': deny((f) => ({ lotId: f.draftLotId })),
  'lot.submit': deny((f) => ({
    lotId: f.draftLotId,
    expectedRowVersion: 1,
    qtyKg: '5',
    materialId: f.materialId,
    siteId: f.siteId,
    harvestDate: '2026-11-01',
  })),
  'lot.amend': deny((f) => ({
    lotId: f.lot1.id,
    reason: 'take it over',
    notes: 'changed by someone else',
  })),
  'lot.list': own('lists lots the active org holds', () => ({ q: 'LOT-ISO' })),
  'lot.get': deny((f) => ({ lotId: f.lot1.id }), true),
  'lot.history': deny((f) => ({ lotId: f.lot1.id }), true),
  'lot.summary': own('totals of the active org’s own lots only'),
  'lot.records': deny((f) => ({ lotId: f.lot1.id }), true),
  // Evidence
  'evidence.upload': deny((f) => ({
    linkedType: 'LOT',
    linkedId: f.lot1.id,
    fileName: 'x.png',
    bytes: PNG(),
  })),
  'evidence.supersede': deny((f) => ({
    supersedesId: f.evidenceId,
    fileName: 'x.png',
    bytes: PNG(),
  })),
  'storage.usage': own('usage of the active org and its pool'),
  // Operations
  'operation.merge': deny((f) => ({ lotIds: [f.lot1.id, f.lot3.id] })),
  'operation.split': deny((f) => ({ lotId: f.lot1.id, outputsKg: ['1'] })),
  'operation.process': deny((f) => ({
    inputs: [{ lotId: f.lot1.id, qtyKg: '2' }],
    steps: ['DRY'],
    outputForm: 'DRIED_WHOLE',
    outputKg: '2',
  })),
  // Transfers
  'transfer.dispatch': deny((f) => ({ lotId: f.lot1.id, toOrgId: f.b.orgId })),
  'transfer.cancel': deny((f) => ({ transferId: f.transfer.id })),
  'transfer.receive': deny((f) => ({ transferId: f.transfer.id, receivedKg: '20' })),
  'transfer.list': own('lists transfers of the active org', () => ({ dir: 'incoming' })),
  'transfer.summary': own('counts transfers of the active org'),
  'transfer.get': deny((f) => ({ transferId: f.transfer.id })),
  // Lab (P40)
  'sample.create': deny((f) => ({ lotId: f.lot1.id, qtyKg: '0.1' })),
  'sample.send': deny((f) => ({ sampleId: f.sampleId, testOrderId: f.testOrderId })),
  'sample.list': own('lists samples the active org took'),
  'sample.summary': own('counts samples the active org took'),
  'testOrder.request': deny((f) => ({
    sampleId: f.sampleId,
    labOrgId: f.lab.orgId,
    specVersionId: f.approvedVersionId,
  })),
  'testOrder.retest': deny((f) => ({ parentId: f.testOrderId, reason: 'retest for the matrix' })),
  'testOrder.accept': deny((f) => ({ testOrderId: f.testOrderId })),
  'testOrder.reject': deny((f) => ({
    testOrderId: f.testOrderId,
    reason: 'rejected by a stranger',
  })),
  'testOrder.summary': own('counts orders addressed to or placed by the active org', () => ({
    side: 'LAB',
  })),
  'testOrder.list': own('lists orders addressed to or placed by the active org', () => ({
    side: 'LAB',
  })),
  'testOrder.get': deny((f) => ({ testOrderId: f.testOrderId })),
  // Results (P41)
  'resultSet.saveDraft': deny((f) => ({ testOrderId: f.testOrderId, results: [] })),
  'resultSet.submit': deny((f) => ({
    resultSetId: f.resultSetId,
    expectedRowVersion: 1,
    coaEvidenceId: f.evidenceId,
  })),
  'resultSet.return': deny((f) => ({
    resultSetId: f.resultSetId,
    reason: 'returned by a stranger',
  })),
  'resultSet.sign': deny((f) => ({ resultSetId: f.resultSetId, expectedRowVersion: 1 })),
  'resultSet.startAmendment': deny((f) => ({
    testOrderId: f.testOrderId,
    reason: 'amended by a stranger',
  })),
  'resultSet.get': deny((f) => ({ testOrderId: f.testOrderId })),
  'resultSet.evaluate': deny((f) => ({ testOrderId: f.testOrderId })),
  // QA (P45)
  'qa.openReview': deny((f) => ({ lotId: f.lot1.id, specVersionId: f.approvedVersionId })),
  'qa.decide': deny((f) => ({
    reviewId: f.reviewId,
    expectedRowVersion: 1,
    reason: 'decided by a stranger',
    allocations: [{ kind: 'REJECT', qtyKg: '1' }],
  })),
  'qa.releaseQuarantine': deny((f) => ({
    reviewId: f.reviewId,
    expectedRowVersion: 1,
    reason: 'released by a stranger',
    dossierHash: '0'.repeat(64),
  })),
  'qa.rejectQuarantine': deny((f) => ({
    reviewId: f.reviewId,
    expectedRowVersion: 1,
    reason: 'rejected by a stranger',
    dossierHash: '0'.repeat(64),
  })),
  'qa.list': own('lists the active org’s reviews'),
  'qa.queue': own('lists the active org’s awaiting lots and reviews'),
  'qa.summary': own('counts the active org’s reviews'),
  'qa.dossier': deny((f) => ({ reviewId: f.reviewId })),
  // Lineage, investigations, recall (P46). The investigator may read the flagged lot's lineage.
  'lineage.trace': deny((f) => ({ code: f.lot1.code }), true),
  'lineage.recallImpact': deny((f) => ({ code: f.lot1.code }), true),
  'investigation.raise': deny((f) => ({ rootLotId: f.lot3.id, reason: 'raised by a stranger' })),
  'investigation.clear': deny((f) => ({ flagId: f.aFlagId, reason: 'cleared by a stranger' })),
  'lot.recall': deny((f) => ({ lotId: f.lot1.id, reason: 'recalled by a stranger' })),
  // Passport, notifications, My Work (P47)
  'passport.publish': deny((f) => ({ lotId: f.lot1.id })),
  'passport.revoke': deny((f) => ({ lotId: f.lot1.id })),
  'notification.list': own('lists the caller’s visible notifications in the active org'),
  'notification.markRead': own(
    'marks only notifications the caller can see; another org’s ids are ignored',
    (f) => ({ notificationIds: [f.aNotificationId] }),
  ),
  'notification.markAllRead': own('marks the caller’s own visible notifications'),
  'mywork.queue': own('queues of the active org and the caller’s roles'),
  'profile.update': own('changes only the caller’s own preferences', () => ({ theme: 'dark' })),
  // Sandbox (P48): only for sandbox orgs; checkpoints only for the seed (SYSTEM).
  'sandbox.reset': deny(() => ({ to: 'FULL' })),
  'sandbox.storyCheckpoint': deny(() => ({ checkpoint: 'S0' })),
  'sandbox.storyAdvance': deny(() => ({
    storyId: '0195a0d0-0000-7000-8000-0000000000aa',
    step: 1,
  })),
  'sandbox.storyProgress': deny(() => ({ storyId: '0195a0d0-0000-7000-8000-0000000000aa' })),
};

const registry = [
  ...listCommands().map((d) => ({ name: d.name, isQuery: false })),
  ...listQueries().map((d) => ({ name: d.name, isQuery: true })),
];

async function run(name: string, isQuery: boolean, input: unknown, as: Actor) {
  try {
    const res = isQuery
      ? await runQuery(name, input, ctxOf(as))
      : await runCommand(name, input, ctxOf(as));
    return { ok: true as const, code: 'OK', body: res as unknown };
  } catch (e) {
    return {
      ok: false as const,
      code: e instanceof AppError ? e.code : `OTHER:${String(e)}`,
      body: errorBody(e),
    };
  }
}

beforeAll(async () => {
  const [a, b, c, inv] = [await actor('A'), await actor('B'), await actor('C'), await actor('I')];
  const aMember = uuidv7();
  await prisma.user.create({
    data: { id: aMember, name: 'A second', email: `m-${aMember}@test.local` },
  });
  await prisma.membership.create({
    data: { id: uuidv7(), orgId: a.orgId, userId: aMember, roles: ['COLLECTOR'] },
  });
  const [x, y] = orderedPair(a.orgId, b.orgId);
  const link = await prisma.partnerLink.create({
    data: { id: uuidv7(), orgAId: x, orgBId: y, status: 'ACTIVE', requestedByOrg: a.orgId },
  });

  const materialId = (
    await prisma.material.create({
      data: {
        id: uuidv7(),
        botanicalName: `Isolatia matrix${uuidv7().slice(-6)}`,
        plantPart: 'ROOT',
      },
    })
  ).id;
  const site = await prisma.site.create({
    data: {
      id: uuidv7(),
      orgId: a.orgId,
      name: 'A secret field',
      type: 'CULTIVATED',
      district: 'Nashik',
      state: 'Maharashtra',
      lat: '19.997453',
      lng: '73.789802',
    },
  });
  fx = { a, aMember, b, c, inv, materialId, siteId: site.id, linkId: link.id } as Fixtures;

  const spec = (
    await runCommand('spec.create', { materialId, form: 'POWDER', name: 'A spec' }, ctxOf(a))
  ).data as { id: string };
  const draft = (await runCommand('specVersion.createDraft', { specId: spec.id }, ctxOf(a)))
    .data as { id: string };
  const lotDraft = (
    await runCommand(
      'lot.createDraft',
      { materialId, form: 'FRESH', qtyKg: '5', siteId: site.id },
      ctxOf(a),
    )
  ).data as { id: string };
  const invite = (await runCommand('member.invite', { roles: ['COLLECTOR'] }, ctxOf(a))).data as {
    token?: string;
    url?: string;
  };

  const lot1 = await makeLot(a);
  const lot3 = await makeLot(a);
  const shipped = await makeLot(a);
  const evidence = (
    await runCommand(
      'evidence.upload',
      { linkedType: 'LOT', linkedId: lot1.id, fileName: 'a.png', bytes: PNG() },
      ctxOf(a),
    )
  ).data as { id: string };
  const transfer = (
    await runCommand('transfer.dispatch', { lotId: shipped.id, toOrgId: b.orgId }, ctxOf(a))
  ).data as { id: string; code: string };
  await prisma.investigationFlag.create({
    data: {
      id: uuidv7(),
      lotId: lot1.id,
      raisedByOrgId: inv.orgId,
      raisedByUserId: inv.userId,
      rootLotId: lot1.id,
      reason: 'shared supplier under investigation',
    },
  });

  // Lab fixtures (P40): an approved spec, a sample of lot3 and a test order to A's partner lab.
  const lab = await actor('L');
  await prisma.organization.update({ where: { id: lab.orgId }, data: { kinds: ['LAB'] } });
  const [lx, ly] = orderedPair(a.orgId, lab.orgId);
  await prisma.partnerLink.create({
    data: { id: uuidv7(), orgAId: lx, orgBId: ly, status: 'ACTIVE', requestedByOrg: a.orgId },
  });
  const approvedSpec = await prisma.spec.create({
    data: {
      id: uuidv7(),
      orgId: a.orgId,
      materialId,
      form: 'DRIED_WHOLE',
      name: 'A approved spec',
    },
  });
  const approved = await prisma.specVersion.create({
    data: {
      id: uuidv7(),
      specId: approvedSpec.id,
      version: 1,
      status: 'APPROVED',
      approvedBy: a.userId,
      approvedAt: new Date(),
    },
  });
  await prisma.specParameter.create({
    data: {
      id: uuidv7(),
      specVersionId: approved.id,
      code: 'PB',
      name: 'Lead',
      unit: 'ppm',
      method: 'ICP-MS',
      limitType: 'MAX',
      max: '10',
      requirement: 'REQUIRED',
      displayOrder: 0,
    },
  });
  const sample = (await runCommand('sample.create', { lotId: lot3.id, qtyKg: '0.5' }, ctxOf(a)))
    .data as { id: string; code: string; operationId: string };
  const order = (
    await runCommand(
      'testOrder.request',
      { sampleId: sample.id, labOrgId: lab.orgId, specVersionId: approved.id },
      ctxOf(a),
    )
  ).data as { id: string; code: string };

  const resultSet = await prisma.resultSet.create({
    data: {
      id: uuidv7(),
      testOrderId: order.id,
      version: 1,
      status: 'SUBMITTED',
      enteredBy: lab.userId,
      submittedBy: lab.userId,
    },
  });

  const review = await prisma.qaReview.create({
    data: {
      id: uuidv7(),
      code: `QA-ISO-${uuidv7().slice(-6)}`,
      lotId: lot1.id,
      orgId: a.orgId,
      qtyUnderReviewG: 1_000n,
      specVersionId: approved.id,
      openedBy: a.userId,
    },
  });

  // A flag A raised itself (on lot3): nobody else may clear it.
  const aFlag = await prisma.investigationFlag.create({
    data: {
      id: uuidv7(),
      lotId: lot3.id,
      raisedByOrgId: a.orgId,
      raisedByUserId: a.userId,
      rootLotId: lot3.id,
      reason: 'internal check',
    },
  });

  const aNotification = await prisma.notification.create({
    data: { id: uuidv7(), orgId: a.orgId, type: 'A_ONLY', entityType: 'LOT', entityId: lot1.id },
  });

  const token = invite.token ?? invite.url?.split('/').pop() ?? '';
  Object.assign(fx, {
    lab,
    approvedVersionId: approved.id,
    sampleId: sample.id,
    testOrderId: order.id,
    resultSetId: resultSet.id,
    reviewId: review.id,
    aFlagId: aFlag.id,
    aNotificationId: aNotification.id,
    specId: spec.id,
    draftVersionId: draft.id,
    draftLotId: lotDraft.id,
    lot1: { id: lot1.id, code: lot1.code ?? '' },
    lot3: { id: lot3.id, code: lot3.code ?? '' },
    shipped: { id: shipped.id, code: shipped.code ?? '' },
    transfer: { id: transfer.id, code: transfer.code },
    evidenceId: evidence.id,
    inviteToken: token.length >= 20 ? token : 'x'.repeat(40),
  });
  foreign = [
    a.orgId,
    a.slug,
    a.userId,
    aMember,
    site.id,
    'A secret field',
    '19.997453',
    '73.789802',
    'Sita Bai',
    'A-internal note',
    spec.id,
    draft.id,
    lotDraft.id,
    lot1.id,
    lot1.code ?? '',
    lot3.id,
    lot3.code ?? '',
    shipped.id,
    shipped.code ?? '',
    evidence.id,
    transfer.id,
    transfer.code,
    link.id,
    b.orgId,
    approvedSpec.id,
    approved.id,
    sample.id,
    sample.code,
    sample.operationId,
    order.id,
    order.code,
    resultSet.id,
    review.id,
    review.code,
    aFlag.id,
    aNotification.id,
  ].filter((s) => s.length > 0);
});

describe('coverage', () => {
  it('every registry entry has a matrix entry, and every matrix entry is registered (100%)', () => {
    const names = registry.map((r) => r.name).sort();
    expect(Object.keys(MATRIX).sort()).toEqual(names);
    expect(Object.keys(MATRIX)).toHaveLength(listCommands().length + listQueries().length);
  });
});

describe('R12: an unrelated org (C) can neither see nor change anything of A’s', () => {
  it.each(registry.map((r) => [r.name, r.isQuery] as const))('%s', async (name, isQuery) => {
    const entry = MATRIX[name];
    if (!entry) throw new Error(`No matrix entry for ${name}`);
    const before = await snapshotA();
    const input = entry.input(fx);
    const res = await run(name, isQuery, input, fx.c);
    if (entry.kind === 'deny') {
      expect(['E_NOT_FOUND', 'E_FORBIDDEN'], `${name} → ${res.code}`).toContain(res.code);
    } else {
      expect(res.code.startsWith('OTHER'), `${name} crashed: ${res.code}`).toBe(false);
    }
    const shown = entry.kind === 'own' ? (entry.mayShow?.(fx) ?? []) : [];
    expectNoLeak(
      res.body,
      foreign.filter((v) => !shown.includes(v)),
      input,
    );
    expect(await snapshotA()).toBe(before);
  });
});

describe('R15: an org with an investigation flag sees the flagged lot read-only', () => {
  it('may read the flagged lot (shared view, no personal data)', async () => {
    const res = await run('lot.get', true, { lotId: fx.lot1.id }, fx.inv);
    expect(res.code).toBe('OK');
    const data = (res.body as { data: { view: string; code: string } }).data;
    expect(data).toMatchObject({ view: 'SHARED', code: fx.lot1.code });
    expectNoLeak(res.body, ['Sita Bai', 'A-internal note', '19.997453', 'A secret field']);
  });

  it('lot.records gives the investigator no ledger and none of A’s rows', async () => {
    const res = await run('lot.records', true, { lotId: fx.lot1.id }, fx.inv);
    expect(res.code).toBe('OK');
    expect((res.body as { data: unknown }).data).toMatchObject({
      ledger: null,
      transfers: [],
      testOrders: [],
      qaReviews: [],
    });
  });

  it.each(
    registry
      .filter((r) => MATRIX[r.name]?.kind === 'deny')
      .map((r) => [r.name, r.isQuery] as const),
  )('%s on A’s records is refused or read-only for the investigator', async (name, isQuery) => {
    const entry = MATRIX[name];
    if (entry?.kind !== 'deny') return;
    const before = await snapshotA();
    const res = await run(name, isQuery, entry.input(fx), fx.inv);
    if (entry.investigatorReads) expect(res.code).toBe('OK');
    else expect(['E_NOT_FOUND', 'E_FORBIDDEN'], `${name} → ${res.code}`).toContain(res.code);
    expect(await snapshotA()).toBe(before);
  });
});

describe('a partner (B) sees only transfer-related lots', () => {
  it('B sees the shipped lot (shared view) and its transfer, nothing else of A’s', async () => {
    const shared = await run('lot.get', true, { lotId: fx.shipped.id }, fx.b);
    expect(shared.code).toBe('OK');
    expect((shared.body as { data: { view: string } }).data.view).toBe('SHARED');
    expectNoLeak(shared.body, [
      'Sita Bai',
      'A-internal note',
      '19.997453',
      '73.789802',
      'A secret field',
    ]);

    expect((await run('transfer.get', true, { transferId: fx.transfer.id }, fx.b)).code).toBe('OK');
    for (const lotId of [fx.lot1.id, fx.lot3.id, fx.draftLotId]) {
      expect((await run('lot.get', true, { lotId }, fx.b)).code).toBe('E_NOT_FOUND');
    }
    const list = await run('lot.list', true, {}, fx.b);
    expectNoLeak(list.body, [fx.lot1.id, fx.lot3.id, fx.draftLotId, fx.shipped.id]);
    // Partnership grants no access to A's catalog, sites or evidence.
    expect((await run('spec.get', true, { specId: fx.specId }, fx.b)).code).toBe('E_NOT_FOUND');
    expect((await run('site.update', false, { siteId: fx.siteId, name: 'x' }, fx.b)).code).toMatch(
      /E_NOT_FOUND|E_FORBIDDEN/,
    );
    expect(
      (
        await run(
          'evidence.upload',
          false,
          { linkedType: 'LOT', linkedId: fx.shipped.id, fileName: 'b.png', bytes: PNG() },
          fx.b,
        )
      ).code,
    ).toMatch(/E_NOT_FOUND|E_FORBIDDEN/);
  });
});
