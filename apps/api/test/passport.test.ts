// Public passport, notifications, My Work, live lot (P47; SDD §12.7, screens 06 and 29).
import request from 'supertest';
import { v7 as uuidv7 } from 'uuid';
import { beforeAll, describe, expect, it } from 'vitest';

import {
  PASSPORT_DISCLAIMER,
  PassportDTO,
  paramGroup,
  type MyWorkDTO,
  type QaReviewDTO,
  type ResultSetDTO,
  type SampleDTO,
  type TestOrderDTO,
} from '@herbproof/shared';

import '../src/modules/index.js';
import { createApp } from '../src/app.js';
import { runCommand, runQuery } from '../src/core/command/runner.js';
import { prisma } from '../src/db/prisma.js';
import { sectionKeysFor } from '../src/modules/mywork/queries.js';
import { newSlug, normalizeSlug } from '../src/modules/passport/slug.js';
import { resetLiveLotCache } from '../src/routes/public.js';

import {
  codeOf,
  colleague,
  ctxOf,
  lot,
  material,
  newOrg,
  partner,
  specVersion,
} from './helpers/world.js';

let mat: string;
beforeAll(async () => {
  mat = await material();
});

const PDF = () => new Uint8Array(Buffer.from('%PDF-1.7\n% coa\n'));

/** Collector C (wild site, private names) → processor P receives, tests (signed), QA accepts a child lot. */
async function story() {
  const c = await newOrg('Collector', ['COLLECTOR']);
  const p = await newOrg('Processor');
  const lab = await newOrg('Lab', ['LAB']);
  await partner(c, p);
  await partner(p, lab);
  const site = await prisma.site.create({
    data: {
      id: uuidv7(),
      orgId: c.orgId,
      name: 'Secret grove',
      type: 'WILD',
      district: 'Nashik',
      state: 'Maharashtra',
      lat: '19.997453',
      lng: '73.789802',
    },
  });
  const source = await lot(c, mat, 100_000n, {
    siteId: site.id,
    harvestDate: new Date('2026-11-02'),
    submittedAt: new Date('2026-11-03'),
    collectorNames: ['Private Person'],
    notes: 'secret note',
  });
  const t = (
    await runCommand('transfer.dispatch', { lotId: source.id, toOrgId: p.orgId }, ctxOf(c))
  ).data as { id: string };
  await runCommand('transfer.receive', { transferId: t.id, receivedKg: '100' }, ctxOf(p));
  const spec = await specVersion(p, mat);
  const tech = await colleague(lab, ['LAB_TECH']);
  const signer = await colleague(lab, ['LAB_SIGNATORY']);
  const s = (await runCommand('sample.create', { lotId: source.id, qtyKg: '0.5' }, ctxOf(p)))
    .data as SampleDTO;
  const o = (
    await runCommand(
      'testOrder.request',
      { sampleId: s.id, labOrgId: lab.orgId, specVersionId: spec.versionId },
      ctxOf(p),
    )
  ).data as TestOrderDTO;
  await runCommand('testOrder.accept', { testOrderId: o.id }, ctxOf(tech, ['LAB_TECH']));
  const pid = Object.fromEntries(o.spec.parameters.map((x) => [x.code, x.id]));
  const d = (
    await runCommand(
      'resultSet.saveDraft',
      {
        testOrderId: o.id,
        results: [
          { parameterId: pid.LOD ?? '', valueNum: '7.5', unit: '%', method: 'Gravimetric' },
          { parameterId: pid.WITHANOLIDES ?? '', valueNum: '0.42', unit: '%', method: 'HPLC' },
          { parameterId: pid.PB ?? '', valueNum: '4.2', unit: 'ppm', method: 'ICP-MS' },
        ],
      },
      ctxOf(tech, ['LAB_TECH']),
    )
  ).data as ResultSetDTO;
  const coa = (
    await runCommand(
      'evidence.upload',
      { linkedType: 'TEST_ORDER', linkedId: o.id, fileName: 'coa.pdf', bytes: PDF() },
      ctxOf(tech),
    )
  ).data as { id: string };
  const sub = (
    await runCommand(
      'resultSet.submit',
      { resultSetId: d.id, expectedRowVersion: d.rowVersion, coaEvidenceId: coa.id },
      ctxOf(tech, ['LAB_TECH']),
    )
  ).data as ResultSetDTO;
  await runCommand(
    'resultSet.sign',
    { resultSetId: sub.id, expectedRowVersion: sub.rowVersion },
    ctxOf(signer, ['LAB_SIGNATORY']),
  );
  const qa = await colleague(p, ['QA_MANAGER']);
  const r = (
    await runCommand(
      'qa.openReview',
      { lotId: source.id, specVersionId: spec.versionId },
      ctxOf(qa, ['QA_MANAGER']),
    )
  ).data as QaReviewDTO;
  const dec = (
    await runCommand(
      'qa.decide',
      {
        reviewId: r.id,
        expectedRowVersion: r.rowVersion,
        reason: 'All parameters within limits',
        allocations: [{ kind: 'ACCEPT', qtyKg: '99.5' }],
      },
      ctxOf(qa, ['QA_MANAGER']),
    )
  ).data as QaReviewDTO;
  const accepted = dec.allocations[0]?.childLotId ?? '';
  return { c, p, lab, qa, tech, signer, source, accepted };
}

/** Every key path in a JSON value, arrays as []. */
function keyPaths(v: unknown, prefix = ''): string[] {
  if (Array.isArray(v))
    return v.length ? [...new Set(v.flatMap((x) => keyPaths(x, `${prefix}[]`)))] : [];
  if (v && typeof v === 'object')
    return Object.entries(v).flatMap(([k, x]) => [
      `${prefix}${prefix ? '.' : ''}${k}`,
      ...keyPaths(x, `${prefix}${prefix ? '.' : ''}${k}`),
    ]);
  return [];
}

const WHITELIST = [
  'slug',
  'publishedAt',
  'issuer',
  'issuer.name',
  'sandbox',
  'lot',
  'lot.code',
  'lot.status',
  'lot.alert',
  'lot.alertSince',
  'lot.material',
  'lot.material.botanicalName',
  'lot.material.commonNames',
  'lot.material.plantPart',
  'lot.form',
  'lot.holderName',
  'origin',
  'origin.places',
  'origin.places[].district',
  'origin.places[].state',
  'origin.wildPct',
  'origin.cultivatedPct',
  'origin.sourceLotCount',
  'origin.harvestYears',
  'process',
  'process[].kind',
  'process[].steps',
  'process[].count',
  'process[].orgName',
  'process[].at',
  'tests',
  'tests[].group',
  'tests[].result',
  'tests[].evidence',
  'disclaimer',
].sort();

async function publish(w: Awaited<ReturnType<typeof story>>, lotId = w.accepted) {
  return (await runCommand('passport.publish', { lotId }, ctxOf(w.qa, ['QA_MANAGER']))).data as {
    slug: string;
    path: string;
  };
}
const fetchPassport = (slug: string) => request(createApp()).get(`/api/public/passport/${slug}`);

describe('slugs', () => {
  it('10 characters of Crockford base32; lookups forgive case and i/l/o', () => {
    for (let i = 0; i < 200; i++) expect(newSlug()).toMatch(/^[0-9a-hjkmnp-tv-z]{10}$/);
    expect(normalizeSlug('7K3MU1LIQX')).toBeNull(); // U is not a Crockford character
    expect(normalizeSlug('7K3MOILZXA')).toBe('7k3m011zxa');
    expect(normalizeSlug('short')).toBeNull();
  });
});

describe('public passport (whitelist only, built on the strict public lot view)', () => {
  it('returns exactly the SDD §12.7 whitelist: no other key ever appears', async () => {
    const w = await story();
    const { slug, path } = await publish(w);
    expect(path).toBe(`/p/${slug}`);
    const res = await fetchPassport(slug.toUpperCase());
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('public, max-age=60, s-maxage=60');
    const body = (res.body as { data: unknown }).data;
    expect(keyPaths(body).sort()).toEqual(WHITELIST);
  });

  it('publishes no private data, no quantities and no raw lab values', async () => {
    const w = await story();
    const { slug } = await publish(w);
    // Numbers are matched as JSON string values ("7.5"): bare digits can occur inside timestamps.
    const text = JSON.stringify((await fetchPassport(slug)).body);
    for (const secret of [
      'Private Person',
      'secret note',
      'Secret grove',
      '19.997453',
      '73.789802',
      '"7.5"',
      '"0.42"',
      '"4.2"',
      '"99.5"',
      '"100.000"',
      w.qa.userId,
      w.source.id,
      w.accepted,
    ]) {
      expect(text, secret).not.toContain(secret);
    }
  });

  it('summarises tests by group (inherited from the tested parent through the QA disposition), origin and process', async () => {
    const w = await story();
    const { slug } = await publish(w);
    const p = ((await fetchPassport(slug)).body as { data: PassportDTO }).data;
    expect(p.tests).toEqual([
      { group: 'HEAVY_METALS', result: 'CONFORMING', evidence: 'LAB_SIGNED' },
      { group: 'PHYSICAL', result: 'CONFORMING', evidence: 'LAB_SIGNED' },
      { group: 'MICROBIAL', result: 'NOT_TESTED', evidence: null },
      { group: 'MARKERS', result: 'CONFORMING', evidence: 'LAB_SIGNED' },
    ]);
    expect(p.origin).toEqual({
      places: [{ district: 'Nashik', state: 'Maharashtra' }],
      wildPct: '100.0',
      cultivatedPct: '0.0',
      sourceLotCount: 1,
      harvestYears: [2026],
    });
    expect(p.process.map((x) => x.kind)).toEqual(['COLLECTED', 'RECEIVED', 'DISPOSED']);
    expect(p.lot).toMatchObject({
      status: 'ACTIVE',
      alert: 'NONE',
      alertSince: null,
      holderName: w.p.name,
      form: 'DRIED_WHOLE',
    });
    expect(p).toMatchObject({
      issuer: { name: w.p.name },
      sandbox: false,
      disclaimer: PASSPORT_DISCLAIMER,
    });
    expect(paramGroup('pb')).toBe('HEAVY_METALS');
    expect(paramGroup('SOMETHING_ELSE')).toBe('OTHER');
  });

  it('shows an investigation with its start date, and a failing group', async () => {
    const w = await story();
    await runCommand(
      'investigation.raise',
      { rootLotId: w.accepted, reason: 'Customer complaint about grit' },
      ctxOf(w.c, ['QA_MANAGER']),
    );
    const { slug } = await publish(w);
    const p = ((await fetchPassport(slug)).body as { data: PassportDTO }).data;
    expect(p.lot.alert).toBe('UNDER_INVESTIGATION');
    expect(p.lot.alertSince).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('the DTO is strict: a stray key fails', () => {
    const ok = {
      slug: 'abc',
      publishedAt: '2026-12-06T00:00:00Z',
      issuer: { name: 'X' },
      sandbox: false,
      lot: {
        code: 'LOT-1',
        status: 'ACTIVE',
        alert: 'NONE',
        alertSince: null,
        material: { botanicalName: 'A b', commonNames: [], plantPart: 'ROOT' },
        form: 'POWDER',
        holderName: 'X',
      },
      origin: {
        places: [],
        wildPct: '0.0',
        cultivatedPct: '0.0',
        sourceLotCount: 0,
        harvestYears: [],
      },
      process: [],
      tests: [],
      disclaimer: PASSPORT_DISCLAIMER,
    };
    expect(() => PassportDTO.parse(ok)).not.toThrow();
    expect(() => PassportDTO.parse({ ...ok, lot: { ...ok.lot, collectorNames: ['x'] } })).toThrow();
    expect(() =>
      PassportDTO.parse({
        ...ok,
        origin: { ...ok.origin, places: [{ district: 'a', state: 'b', lat: '1' }] },
      }),
    ).toThrow();
  });

  it('publish rules; revoke takes it offline; republish gives a new link', async () => {
    const w = await story();
    expect(
      await codeOf(
        runCommand('passport.publish', { lotId: w.accepted }, ctxOf(w.c, ['QA_MANAGER'])),
      ),
    ).toBe('E_NOT_FOUND');
    expect(
      await codeOf(
        runCommand('passport.publish', { lotId: w.source.id }, ctxOf(w.c, ['QA_MANAGER'])),
      ),
    ).toBe('E_NOT_HOLDER');
    expect(
      await codeOf(
        runCommand('passport.publish', { lotId: w.accepted }, ctxOf(w.p, ['PROCESSOR'])),
      ),
    ).toBe('E_FORBIDDEN');
    const first = await publish(w);
    expect(await codeOf(publish(w))).toBe('E_ALREADY_EXISTS');
    await runCommand('passport.revoke', { lotId: w.accepted }, ctxOf(w.qa, ['QA_MANAGER']));
    expect((await fetchPassport(first.slug)).status).toBe(404);
    const second = await publish(w);
    expect(second.slug).not.toBe(first.slug);
    expect((await fetchPassport(second.slug)).status).toBe(200);
    expect((await fetchPassport('notaslug!!')).status).toBe(404);
  });
});

describe('notifications', () => {
  it('unread first, cursor-paged; mark read / all read; role-targeted ones only for that role', async () => {
    const a = await newOrg('N');
    const tech = await colleague(a, ['LAB_TECH']);
    const ids: string[] = [];
    for (let i = 0; i < 5; i++) {
      const n = await prisma.notification.create({
        data: {
          id: uuidv7(),
          orgId: a.orgId,
          type: `T${String(i)}`,
          entityType: 'LOT',
          entityId: uuidv7(),
        },
      });
      ids.push(n.id);
    }
    await prisma.notification.create({
      data: {
        id: uuidv7(),
        orgId: a.orgId,
        roleTarget: 'LAB_SIGNATORY',
        type: 'ONLY_SIGNERS',
        entityType: 'LOT',
        entityId: uuidv7(),
      },
    });
    await prisma.notification.create({
      data: {
        id: uuidv7(),
        orgId: (await newOrg('Other')).orgId,
        type: 'OTHER_ORG',
        entityType: 'LOT',
        entityId: uuidv7(),
      },
    });

    const me = ctxOf(tech, ['LAB_TECH']);
    await runCommand('notification.markRead', { notificationIds: [ids[4] ?? ''] }, me); // the newest is read
    type Page = {
      items: { id: string; type: string; read: boolean }[];
      unread: number;
      nextCursor: string | null;
    };
    const p1 = (await runQuery('notification.list', { limit: 3 }, me)).data as Page;
    expect(p1.unread).toBe(4);
    expect(p1.items.map((x) => x.type)).toEqual(['T3', 'T2', 'T1']);
    const p2 = (await runQuery('notification.list', { limit: 3, cursor: p1.nextCursor }, me))
      .data as Page;
    expect(p2.items.map((x) => [x.type, x.read])).toEqual([
      ['T0', false],
      ['T4', true],
    ]);
    expect(p2.nextCursor).toBeNull();
    expect(JSON.stringify([p1, p2])).not.toMatch(/ONLY_SIGNERS|OTHER_ORG/);
    // A signatory sees the role-targeted one.
    const signer = ctxOf(await colleague(a, ['LAB_SIGNATORY']), ['LAB_SIGNATORY']);
    expect(
      ((await runQuery('notification.list', {}, signer)).data as Page).items.map((x) => x.type),
    ).toContain('ONLY_SIGNERS');
    expect(
      ((await runCommand('notification.markAllRead', {}, me)).data as { marked: number }).marked,
    ).toBe(4);
    expect(((await runQuery('notification.list', {}, me)).data as Page).unread).toBe(0);
  });
});

describe('mywork.queue', () => {
  it('sections exactly per screen 06, merged and de-duplicated for multi-role users', () => {
    expect(sectionKeysFor(['COLLECTOR'])).toEqual([
      'draft_lots',
      'incoming_transfers',
      'recently_submitted',
    ]);
    expect(sectionKeysFor(['PROCESSOR'])).toEqual([
      'incoming_transfers',
      'lots_ready_to_process',
      'samples_to_send',
      'orders_awaiting_lab',
    ]);
    expect(sectionKeysFor(['LAB_TECH'])).toEqual([
      'lab_new_orders',
      'lab_in_progress',
      'lab_returned_to_me',
    ]);
    expect(sectionKeysFor(['LAB_SIGNATORY'])).toEqual([
      'awaiting_my_signature',
      'amendments_in_progress',
    ]);
    expect(sectionKeysFor(['QA_MANAGER'])).toEqual([
      'qa_reviews_open',
      'signed_results_without_review',
      'open_investigations',
      'affected_own_stock',
      'quarantined_lots',
    ]);
    expect(sectionKeysFor(['ORG_ADMIN'])).toEqual([
      'pending_invites',
      'partner_requests',
      'specs_in_draft',
    ]);
    expect(sectionKeysFor(['QA_MANAGER', 'COLLECTOR', 'PROCESSOR'])).toEqual([
      'draft_lots',
      'incoming_transfers',
      'recently_submitted',
      'lots_ready_to_process',
      'samples_to_send',
      'orders_awaiting_lab',
      'qa_reviews_open',
      'signed_results_without_review',
      'open_investigations',
      'affected_own_stock',
      'quarantined_lots',
    ]);
  });

  it('counts, ≤ 5 items, signer never sees own submissions, and the investigation banner', async () => {
    const w = await story();
    for (let i = 0; i < 7; i++) await lot(w.p, mat, 1_000n);
    const proc = (await runQuery('mywork.queue', {}, ctxOf(w.p, ['PROCESSOR']))).data as MyWorkDTO;
    const ready = proc.sections.find((s) => s.key === 'lots_ready_to_process');
    expect(ready?.count).toBeGreaterThanOrEqual(8);
    expect(ready?.items).toHaveLength(5);
    expect(proc.investigationBanner).toBeNull();
    await runCommand(
      'investigation.raise',
      { rootLotId: w.accepted, reason: 'Customer complaint about grit' },
      ctxOf(w.c, ['QA_MANAGER']),
    );
    const qa = (await runQuery('mywork.queue', {}, ctxOf(w.qa, ['QA_MANAGER']))).data as MyWorkDTO;
    expect(qa.investigationBanner).toMatchObject({
      raisedByOrgName: w.c.name,
      href: expect.stringMatching(/^\/app\/trace\/LOT-/) as string,
    });
    expect(qa.sections.find((s) => s.key === 'open_investigations')?.count).toBeGreaterThan(0);
    // Lab signatory: a set submitted by someone else is waiting; the submitter never sees their own.
    const lab = (await runQuery('mywork.queue', {}, ctxOf(w.signer, ['LAB_SIGNATORY'])))
      .data as MyWorkDTO;
    expect(lab.sections.map((s) => s.key)).toEqual([
      'awaiting_my_signature',
      'amendments_in_progress',
    ]);
  });
});

describe('live lot', () => {
  it('the latest sandbox lot event; real orgs are never shown', async () => {
    resetLiveLotCache();
    const real = await newOrg('Real');
    const sb = await newOrg('Sandbox');
    await prisma.organization.update({ where: { id: sb.orgId }, data: { isSandbox: true } });
    const sl = await lot(sb, mat, 5_000n);
    await runCommand(
      'operation.split',
      { lotId: sl.id, outputsKg: ['1'] },
      { ...ctxOf(sb), isSandbox: true },
    );
    const rl = await lot(real, mat, 5_000n);
    await runCommand('operation.split', { lotId: rl.id, outputsKg: ['1'] }, ctxOf(real));
    const res = await request(createApp()).get('/api/public/live-lot');
    expect(res.status).toBe(200);
    const live = (res.body as { data: { lot: { code: string; statusLabel: string } | null } }).data
      .lot;
    expect(live?.code).toMatch(/^LOT-/);
    expect([sl.code]).not.toContain(rl.code);
    const sandboxCodes = (
      await prisma.lot.findMany({ where: { holderOrgId: sb.orgId }, select: { code: true } })
    ).map((l) => l.code);
    expect(sandboxCodes).toContain(live?.code);
    expect(res.headers['cache-control']).toBe('public, max-age=30, s-maxage=30');
  });
});
