// QA reviews, dossier, disposition (P45; SDD §13.3, R5, R13, R11).
import { v7 as uuidv7 } from 'uuid';
import { beforeAll, describe, expect, it } from 'vitest';

import {
  MANIFEST,
  type DossierDTO,
  type QaQueueRow,
  type QaReviewDTO,
  type QaSummaryOutput,
  type ResultSetDTO,
  type SampleDTO,
  type TestOrderDTO,
} from '@herbproof/shared';

import '../src/modules/index.js';
import { runCommand, runQuery } from '../src/core/command/runner.js';
import { prisma } from '../src/db/prisma.js';

import {
  codeOf,
  colleague,
  ctxOf,
  lot,
  material,
  newOrg,
  partner,
  specVersion,
  type Actor,
} from './helpers/world.js';

let mat: string;
beforeAll(async () => {
  mat = await material();
});

const PDF = () => new Uint8Array(Buffer.from('%PDF-1.7\n% coa\n'));

/** Signed lab results for `lotId` (sampled by `owner`) against `versionId`, through the real commands. */
async function signedResults(
  owner: Actor,
  lab: Actor,
  lotId: string,
  versionId: string,
  pb = '4.2',
) {
  const tech = await colleague(lab, ['LAB_TECH']);
  const signer = await colleague(lab, ['LAB_SIGNATORY']);
  const s = (await runCommand('sample.create', { lotId, qtyKg: '0.5' }, ctxOf(owner)))
    .data as SampleDTO;
  const t = (
    await runCommand(
      'testOrder.request',
      { sampleId: s.id, labOrgId: lab.orgId, specVersionId: versionId },
      ctxOf(owner),
    )
  ).data as TestOrderDTO;
  await runCommand('testOrder.accept', { testOrderId: t.id }, ctxOf(tech, ['LAB_TECH']));
  const p = Object.fromEntries(t.spec.parameters.map((x) => [x.code, x.id]));
  const draft = (
    await runCommand(
      'resultSet.saveDraft',
      {
        testOrderId: t.id,
        results: [
          { parameterId: p.LOD ?? '', valueNum: '7.5', unit: '%', method: 'Gravimetric' },
          { parameterId: p.WITHANOLIDES ?? '', valueNum: '0.42', unit: '%', method: 'HPLC' },
          { parameterId: p.PB ?? '', valueNum: pb, unit: 'ppm', method: 'ICP-MS' },
        ],
      },
      ctxOf(tech, ['LAB_TECH']),
    )
  ).data as ResultSetDTO;
  const coa = (
    await runCommand(
      'evidence.upload',
      { linkedType: 'TEST_ORDER', linkedId: t.id, fileName: 'coa.pdf', bytes: PDF() },
      ctxOf(tech),
    )
  ).data as { id: string };
  const sub = (
    await runCommand(
      'resultSet.submit',
      { resultSetId: draft.id, expectedRowVersion: draft.rowVersion, coaEvidenceId: coa.id },
      ctxOf(tech, ['LAB_TECH']),
    )
  ).data as ResultSetDTO;
  await runCommand(
    'resultSet.sign',
    { resultSetId: sub.id, expectedRowVersion: sub.rowVersion },
    ctxOf(signer, ['LAB_SIGNATORY']),
  );
  return t;
}

/**
 * Collector C declares a lot, dispatches 185 kg to processor P, P receives 180 + 4 damaged, samples it
 * and gets it tested; P's QA manager (a different person) reviews it.
 */
async function received() {
  const collector = await newOrg('Collector', ['COLLECTOR']);
  const proc = await newOrg('Processor');
  const lab = await newOrg('Lab', ['LAB']);
  await partner(collector, proc);
  await partner(proc, lab);
  const qa = await colleague(proc, ['QA_MANAGER']);
  const source = await lot(collector, mat, 185_000n, {
    collectorNames: ['Private Collector'],
    notes: 'collector note',
  });
  const t = (
    await runCommand(
      'transfer.dispatch',
      { lotId: source.id, toOrgId: proc.orgId },
      ctxOf(collector),
    )
  ).data as { id: string };
  await runCommand(
    'transfer.receive',
    { transferId: t.id, receivedKg: '180', damagedKg: '4' },
    ctxOf(proc),
  );
  const spec = await specVersion(proc, mat);
  const order = await signedResults(proc, lab, source.id, spec.versionId);
  return { collector, proc, lab, qa, lotId: source.id, spec, order, transferId: t.id };
}

const asQa = (a: Actor) => ctxOf(a, ['QA_MANAGER']);

async function open(w: Awaited<ReturnType<typeof received>>, qtyUnderReviewKg?: string) {
  return (
    await runCommand(
      'qa.openReview',
      {
        lotId: w.lotId,
        specVersionId: w.spec.versionId,
        ...(qtyUnderReviewKg && { qtyUnderReviewKg }),
      },
      asQa(w.qa),
    )
  ).data as QaReviewDTO;
}

const decide = (
  w: { qa: Actor },
  review: QaReviewDTO,
  allocations: { kind: string; qtyKg: string }[],
  extra: Record<string, unknown> = {},
) =>
  runCommand(
    'qa.decide',
    {
      reviewId: review.id,
      expectedRowVersion: review.rowVersion,
      reason: 'Lead within limits; two bags damp',
      allocations,
      ...extra,
    },
    asQa(w.qa),
  );

describe('qa.openReview', () => {
  it('defaults to the whole lot, links the receiving transfer, codes QA-…', async () => {
    const w = await received();
    const r = await open(w);
    expect(r).toMatchObject({
      status: 'OPEN',
      qtyUnderReview: { qtyKg: '179.500' },
      transferId: w.transferId,
      specVersion: { id: w.spec.versionId },
    });
    expect(r.code).toMatch(/^QA-\d{4}-\d{6}$/);
    expect(await codeOf(open(w))).toBe('E_CONFLICT_VERSION'); // one open review per lot
  });

  it('needs signed results against an APPROVED version, a held usable lot and a sane quantity', async () => {
    const w = await received();
    const other = await specVersion(w.proc, mat);
    expect(
      await codeOf(
        runCommand('qa.openReview', { lotId: w.lotId, specVersionId: other.versionId }, asQa(w.qa)),
      ),
    ).toBe('E_VALIDATION');
    const draft = await specVersion(w.proc, mat, { status: 'DRAFT' });
    expect(
      await codeOf(
        runCommand('qa.openReview', { lotId: w.lotId, specVersionId: draft.versionId }, asQa(w.qa)),
      ),
    ).toBe('E_SPEC_NOT_APPROVED');
    expect(await codeOf(open(w, '179.501'))).toBe('E_QTY_EXCEEDS_AVAILABLE');
    expect(
      await codeOf(
        runCommand(
          'qa.openReview',
          { lotId: w.lotId, specVersionId: w.spec.versionId },
          ctxOf(w.collector, ['QA_MANAGER']),
        ),
      ),
    ).toBe('E_NOT_HOLDER');
    expect(
      await codeOf(
        runCommand(
          'qa.openReview',
          { lotId: w.lotId, specVersionId: w.spec.versionId },
          ctxOf(w.proc, ['PROCESSOR']),
        ),
      ),
    ).toBe('E_FORBIDDEN');
  });
});

describe('qa.dossier', () => {
  it('declared vs received, custody, sample, order, signed set, evaluation, origins, evidence; no private origin data', async () => {
    const w = await received();
    const r = await open(w);
    const d = (await runQuery('qa.dossier', { reviewId: r.id }, asQa(w.qa))).data as DossierDTO;
    expect(d.quantities).toMatchObject({
      declared: { qtyKg: '185.000' },
      current: { qtyKg: '179.500' },
      underReview: { qtyKg: '179.500' },
      received: {
        dispatchedKg: '185.000',
        receivedKg: '180.000',
        damagedKg: '4.000',
        shortageKg: '1.000',
      },
    });
    expect(d.transfers).toHaveLength(1);
    expect(d.testOrder.code).toBe(w.order.code);
    expect(d.resultSet).toMatchObject({
      version: 1,
      signedByName: 'Colleague user',
      submittedByName: 'Colleague user',
    });
    expect(d.evaluation.overall).toBe('PASS');
    expect(d.origins).toEqual([expect.objectContaining({ lotId: w.lotId, sharePct: '100.0' })]);
    expect(d.evidence.map((e) => e.mime)).toContain('application/pdf');
    expect(d.lot.view).toBe('SHARED'); // P holds it, the collector declared it
    expect(JSON.stringify(d)).not.toMatch(/Private Collector|collector note/);
    expect(await codeOf(runQuery('qa.dossier', { reviewId: r.id }, ctxOf(w.collector)))).toBe(
      'E_NOT_FOUND',
    );
  });

  it('the hash is stable for the same dossier and changes when the dossier does', async () => {
    const w = await received();
    const r = await open(w);
    const hash = async () =>
      ((await runQuery('qa.dossier', { reviewId: r.id }, asQa(w.qa))).data as DossierDTO).hash;
    const h1 = await hash();
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
    expect(await hash()).toBe(h1);
    await runCommand(
      'evidence.upload',
      { linkedType: 'LOT', linkedId: w.lotId, fileName: 'photo.pdf', bytes: PDF() },
      ctxOf(w.proc),
    );
    expect(await hash()).not.toBe(h1);
  });

  it('origins of a merged lot carry their exact shares', async () => {
    const w = await received();
    const own = await lot(w.proc, mat, 59_500n);
    const merged = (
      await runCommand('operation.merge', { lotIds: [w.lotId, own.id] }, ctxOf(w.proc))
    ).data as { outputs: { lotId: string }[] };
    const mergedId = merged.outputs[0]?.lotId ?? '';
    const lab = await newOrg('Lab2', ['LAB']);
    await partner(w.proc, lab);
    await signedResults(w.proc, lab, mergedId, w.spec.versionId);
    const r = (
      await runCommand(
        'qa.openReview',
        { lotId: mergedId, specVersionId: w.spec.versionId },
        asQa(w.qa),
      )
    ).data as QaReviewDTO;
    const d = (await runQuery('qa.dossier', { reviewId: r.id }, asQa(w.qa))).data as DossierDTO;
    expect(d.origins.map((o) => [o.lotId, o.sharePct])).toEqual([
      // 179.5 kg (180 received − 0.5 sampled) + 59.5 kg = 239 kg → 75.1 % / 24.9 %.
      [w.lotId, '75.1'],
      [own.id, '24.9'],
    ]);
  });
});

describe('qa.decide', () => {
  it('splits into child lots by kind (DISPOSE op + edges), parent DEPLETED, snapshot + hash, sender notified', async () => {
    const w = await received();
    const r = await open(w);
    const d = (await runQuery('qa.dossier', { reviewId: r.id }, asQa(w.qa))).data as DossierDTO;
    const out = (
      await decide(
        w,
        r,
        [
          { kind: 'ACCEPT', qtyKg: '150' },
          { kind: 'QUARANTINE', qtyKg: '20' },
          { kind: 'REJECT', qtyKg: '9.5' },
        ],
        { dossierHash: d.hash },
      )
    ).data as QaReviewDTO;
    expect(out).toMatchObject({
      status: 'DECIDED',
      dossierSnapshotHash: d.hash,
      decisionReason: 'Lead within limits; two bags damp',
    });
    const children = await prisma.lot.findMany({
      where: { id: { in: out.allocations.map((a) => a.childLotId) } },
    });
    const byKind = Object.fromEntries(
      out.allocations.map((a) => [a.kind, children.find((c) => c.id === a.childLotId)]),
    );
    expect(byKind.ACCEPT).toMatchObject({
      status: 'ACTIVE',
      qtyG: 150_000n,
      originType: 'DERIVED',
      holderOrgId: w.proc.orgId,
    });
    expect(byKind.QUARANTINE).toMatchObject({ status: 'QUARANTINED', qtyG: 20_000n });
    expect(byKind.REJECT).toMatchObject({ status: 'REJECTED', qtyG: 9_500n });
    expect(children.every((c) => /^LOT-\d{4}-\d{6}$/.test(c.code ?? ''))).toBe(true);
    expect(await prisma.lot.findUniqueOrThrow({ where: { id: w.lotId } })).toMatchObject({
      qtyG: 0n,
      status: 'DEPLETED',
    });
    expect(
      await prisma.lineageEdge.count({
        where: { parentLotId: w.lotId, childLotId: { in: children.map((c) => c.id) } },
      }),
    ).toBe(3);
    const op = await prisma.operation.findFirstOrThrow({
      where: { type: 'DISPOSE', orgId: w.proc.orgId },
    });
    expect(op.params).toMatchObject({ qaReviewId: r.id });
    const review = await prisma.qaReview.findUniqueOrThrow({ where: { id: r.id } });
    expect(review.evaluationSnapshot).toMatchObject({
      overall: 'PASS',
      specVersionId: w.spec.versionId,
    });
    expect(
      await prisma.notification.count({ where: { orgId: w.collector.orgId, type: 'QA_DECIDED' } }),
    ).toBe(1);
    // Decided once only.
    expect(
      await codeOf(
        decide(w, { ...r, rowVersion: out.rowVersion }, [{ kind: 'ACCEPT', qtyKg: '179.5' }]),
      ),
    ).toBe('E_CONFLICT_VERSION');
  });

  it('R5: Σ allocations must equal the quantity under review, each > 0; a partial review keeps the rest', async () => {
    const w = await received();
    const r = await open(w, '100');
    expect(
      await codeOf(
        decide(w, r, [
          { kind: 'ACCEPT', qtyKg: '60' },
          { kind: 'REJECT', qtyKg: '39.999' },
        ]),
      ),
    ).toBe('E_DISPOSITION_SUM');
    expect(await codeOf(decide(w, r, [{ kind: 'ACCEPT', qtyKg: '100.001' }]))).toBe(
      'E_DISPOSITION_SUM',
    );
    expect(
      await codeOf(
        decide(w, r, [
          { kind: 'ACCEPT', qtyKg: '100' },
          { kind: 'REJECT', qtyKg: '0' },
        ]),
      ),
    ).not.toBe('OK');
    expect(
      await codeOf(
        decide(w, r, [
          { kind: 'ACCEPT', qtyKg: '50' },
          { kind: 'ACCEPT', qtyKg: '50' },
        ]),
      ),
    ).not.toBe('OK');
    expect((await prisma.qaReview.findUniqueOrThrow({ where: { id: r.id } })).status).toBe('OPEN');
    await decide(w, r, [{ kind: 'ACCEPT', qtyKg: '100' }]);
    expect(await prisma.lot.findUniqueOrThrow({ where: { id: w.lotId } })).toMatchObject({
      qtyG: 79_500n,
      status: 'ACTIVE',
    });
  });

  it('a changed dossier is refused when the decider sends the hash they saw', async () => {
    const w = await received();
    const r = await open(w);
    const before = (
      (await runQuery('qa.dossier', { reviewId: r.id }, asQa(w.qa))).data as DossierDTO
    ).hash;
    await runCommand(
      'evidence.upload',
      { linkedType: 'LOT', linkedId: w.lotId, fileName: 'late.pdf', bytes: PDF() },
      ctxOf(w.proc),
    );
    expect(
      await codeOf(decide(w, r, [{ kind: 'ACCEPT', qtyKg: '179.5' }], { dossierHash: before })),
    ).toBe('E_CONFLICT_VERSION');
  });

  it('R13: whoever declared the lot cannot decide on it', async () => {
    const proc = await newOrg('Processor');
    const lab = await newOrg('Lab', ['LAB']);
    await partner(proc, lab);
    const declarer = await colleague(proc, ['QA_MANAGER', 'COLLECTOR']);
    const l = await lot(declarer, mat, 50_000n);
    const spec = await specVersion(proc, mat);
    await signedResults(proc, lab, l.id, spec.versionId);
    const r = (
      await runCommand(
        'qa.openReview',
        { lotId: l.id, specVersionId: spec.versionId },
        asQa(declarer),
      )
    ).data as QaReviewDTO;
    expect(await codeOf(decide({ qa: declarer }, r, [{ kind: 'ACCEPT', qtyKg: '49.5' }]))).toBe(
      'E_SOD_CREATOR_DECIDES',
    );
    const other = await colleague(proc, ['QA_MANAGER']);
    expect(await codeOf(decide({ qa: other }, r, [{ kind: 'ACCEPT', qtyKg: '49.5' }]))).toBe('OK');
  });

  it('R13: whoever submitted the lot, or declared its source, cannot decide either', async () => {
    const proc = await newOrg('Processor');
    const lab = await newOrg('Lab', ['LAB']);
    await partner(proc, lab);
    const site = await prisma.site.create({
      data: {
        id: uuidv7(),
        orgId: proc.orgId,
        name: 'Field',
        type: 'WILD',
        district: 'Nashik',
        state: 'Maharashtra',
      },
    });
    const drafter = await colleague(proc, ['COLLECTOR']);
    const submitter = await colleague(proc, ['COLLECTOR', 'QA_MANAGER']);
    const draft = (
      await runCommand(
        'lot.createDraft',
        {
          materialId: mat,
          form: 'DRIED_WHOLE',
          qtyKg: '50',
          siteId: site.id,
          harvestDate: '2026-11-01',
        },
        ctxOf(drafter, ['COLLECTOR']),
      )
    ).data as { id: string; rowVersion: number };
    await runCommand(
      'lot.submit',
      {
        lotId: draft.id,
        expectedRowVersion: draft.rowVersion,
        qtyKg: '50',
        materialId: mat,
        siteId: site.id,
        harvestDate: '2026-11-01',
      },
      ctxOf(submitter, ['COLLECTOR']),
    );
    // A derived lot (split) whose source was declared by `drafter` and submitted by `submitter`.
    const split = (
      await runCommand('operation.split', { lotId: draft.id, outputsKg: ['30'] }, ctxOf(proc))
    ).data as { outputs: { lotId: string }[] };
    const child = split.outputs[0]?.lotId ?? '';
    const spec = await specVersion(proc, mat);
    await signedResults(proc, lab, child, spec.versionId);
    const r = (
      await runCommand(
        'qa.openReview',
        { lotId: child, specVersionId: spec.versionId },
        asQa(submitter),
      )
    ).data as QaReviewDTO;
    expect(await codeOf(decide({ qa: submitter }, r, [{ kind: 'ACCEPT', qtyKg: '29.5' }]))).toBe(
      'E_SOD_CREATOR_DECIDES',
    );
    const drafterQa = { ...drafter };
    await prisma.membership.updateMany({
      where: { orgId: proc.orgId, userId: drafter.userId },
      data: { roles: ['COLLECTOR', 'QA_MANAGER'] },
    });
    expect(await codeOf(decide({ qa: drafterQa }, r, [{ kind: 'ACCEPT', qtyKg: '29.5' }]))).toBe(
      'E_SOD_CREATOR_DECIDES',
    );
  });

  it('R11: qa.decide is RESERVED: the Copilot can only prepare it, never execute', async () => {
    const w = await received();
    const r = await open(w);
    expect(MANIFEST.commands.find((c) => c.name === 'qa.decide')?.tier).toBe('RESERVED');
    expect(
      await codeOf(
        runCommand(
          'qa.decide',
          {
            reviewId: r.id,
            expectedRowVersion: r.rowVersion,
            reason: 'copilot tries to decide',
            allocations: [{ kind: 'ACCEPT', qtyKg: '179.5' }],
          },
          ctxOf(w.qa, ['QA_MANAGER'], 'COPILOT'),
        ),
      ),
    ).toBe('E_RESERVED_HUMAN_ONLY');
    expect((await prisma.qaReview.findUniqueOrThrow({ where: { id: r.id } })).status).toBe('OPEN');
  });
});

describe('quarantine release / reject (RESERVED, SDD §13.3 v1.4.3)', () => {
  /** A received lot split by a decision into ACCEPT 100 kg + QUARANTINE 79.5 kg; returns the quarantined child. */
  async function quarantinedChild() {
    const w = await received();
    const r = await open(w, '179.5');
    const out = (
      await decide(w, r, [
        { kind: 'ACCEPT', qtyKg: '100' },
        { kind: 'QUARANTINE', qtyKg: '79.5' },
      ])
    ).data as QaReviewDTO;
    const q = out.allocations.find((x) => x.kind === 'QUARANTINE')?.childLotId ?? '';
    return { w, q };
  }
  const openOn = async (w: Awaited<ReturnType<typeof received>>, lotId: string) =>
    (await runCommand('qa.openReview', { lotId, specVersionId: w.spec.versionId }, asQa(w.qa)))
      .data as QaReviewDTO;
  const hashOf = async (w: Awaited<ReturnType<typeof received>>, reviewId: string) =>
    ((await runQuery('qa.dossier', { reviewId }, asQa(w.qa))).data as DossierDTO).hash;
  const decideQ = (
    w: { qa: Actor },
    name: string,
    r: QaReviewDTO,
    dossierHash: string,
    reason = 'Moisture rechecked at 8%',
  ) =>
    runCommand(
      name,
      { reviewId: r.id, expectedRowVersion: r.rowVersion, reason, dossierHash },
      asQa(w.qa),
    );

  it('no one-click release: a review with its own dossier hash, a reason and something new is required', async () => {
    const { w, q } = await quarantinedChild();
    // The old one-click shape is gone.
    expect(
      await codeOf(
        runCommand(
          'qa.releaseQuarantine',
          { lotId: q, reason: 'just release it please' },
          asQa(w.qa),
        ),
      ),
    ).not.toBe('OK');
    // A quarantine review covers the whole lot and is judged on the parent's signed results.
    expect(
      await codeOf(
        runCommand(
          'qa.openReview',
          { lotId: q, specVersionId: w.spec.versionId, qtyUnderReviewKg: '10' },
          asQa(w.qa),
        ),
      ),
    ).toBe('E_VALIDATION');
    const r = await openOn(w, q);
    expect(r.qtyUnderReview.qtyKg).toBe('79.500');
    const h = await hashOf(w, r.id);
    // Nothing new since the quarantine decision → refused, nothing changes.
    expect(await codeOf(decideQ(w, 'qa.releaseQuarantine', r, h))).toBe('E_VALIDATION');
    expect(await codeOf(decideQ(w, 'qa.releaseQuarantine', r, h, 'short'))).not.toBe('OK');
    expect(await codeOf(decideQ(w, 'qa.releaseQuarantine', r, '0'.repeat(64)))).toBe(
      'E_CONFLICT_VERSION',
    );
    expect((await prisma.lot.findUniqueOrThrow({ where: { id: q } })).status).toBe('QUARANTINED');
    expect((await prisma.qaReview.findUniqueOrThrow({ where: { id: r.id } })).status).toBe('OPEN');
    // qa.decide can't be used on a quarantine review.
    expect(await codeOf(decide(w, r, [{ kind: 'ACCEPT', qtyKg: '79.5' }]))).toBe(
      'E_LOT_NOT_USABLE',
    );
    // New evidence changes the dossier: the old hash is refused, the new one releases it.
    await runCommand(
      'evidence.upload',
      { linkedType: 'LOT', linkedId: q, fileName: 'moisture-recheck.pdf', bytes: PDF() },
      ctxOf(w.proc),
    );
    expect(await codeOf(decideQ(w, 'qa.releaseQuarantine', r, h))).toBe('E_CONFLICT_VERSION');
    const h2 = await hashOf(w, r.id);
    expect(h2).not.toBe(h);
    expect(
      await codeOf(decideQ(w, 'qa.releaseQuarantine', r, h2, 'Moisture recheck at 8% attached')),
    ).toBe('OK');
    expect((await prisma.lot.findUniqueOrThrow({ where: { id: q } })).status).toBe('ACTIVE');
    const done = await prisma.qaReview.findUniqueOrThrow({ where: { id: r.id } });
    expect(done).toMatchObject({ status: 'DECIDED', dossierSnapshotHash: h2 });
  });

  it('newly signed lab results (a retest of the retained sample) also count as something new', async () => {
    const { w, q } = await quarantinedChild();
    const r = await openOn(w, q);
    const tech = await colleague(w.lab, ['LAB_TECH']);
    const signer = await colleague(w.lab, ['LAB_SIGNATORY']);
    const child = (
      await runCommand(
        'testOrder.retest',
        { parentId: w.order.id, reason: 'Recheck moisture on retained sample' },
        ctxOf(w.proc),
      )
    ).data as TestOrderDTO;
    await runCommand('testOrder.accept', { testOrderId: child.id }, ctxOf(tech, ['LAB_TECH']));
    const p = Object.fromEntries(child.spec.parameters.map((x) => [x.code, x.id]));
    const draft = (
      await runCommand(
        'resultSet.saveDraft',
        {
          testOrderId: child.id,
          results: [
            { parameterId: p.LOD ?? '', valueNum: '7.9', unit: '%', method: 'Gravimetric' },
            { parameterId: p.WITHANOLIDES ?? '', valueNum: '0.41', unit: '%', method: 'HPLC' },
            { parameterId: p.PB ?? '', valueNum: '4.0', unit: 'ppm', method: 'ICP-MS' },
          ],
        },
        ctxOf(tech, ['LAB_TECH']),
      )
    ).data as ResultSetDTO;
    const coa = (
      await runCommand(
        'evidence.upload',
        { linkedType: 'TEST_ORDER', linkedId: child.id, fileName: 'coa2.pdf', bytes: PDF() },
        ctxOf(tech),
      )
    ).data as { id: string };
    const sub = (
      await runCommand(
        'resultSet.submit',
        { resultSetId: draft.id, expectedRowVersion: draft.rowVersion, coaEvidenceId: coa.id },
        ctxOf(tech, ['LAB_TECH']),
      )
    ).data as ResultSetDTO;
    await runCommand(
      'resultSet.sign',
      { resultSetId: sub.id, expectedRowVersion: sub.rowVersion },
      ctxOf(signer, ['LAB_SIGNATORY']),
    );
    expect(await codeOf(decideQ(w, 'qa.releaseQuarantine', r, await hashOf(w, r.id)))).toBe('OK');
    expect((await prisma.lot.findUniqueOrThrow({ where: { id: q } })).status).toBe('ACTIVE');
  });

  it('reject needs the review, its hash and a reason, but no new proof; RESERVED; strangers see nothing', async () => {
    const { w, q } = await quarantinedChild();
    const r = await openOn(w, q);
    const h = await hashOf(w, r.id);
    expect(
      await codeOf(
        runCommand(
          'qa.rejectQuarantine',
          {
            reviewId: r.id,
            expectedRowVersion: r.rowVersion,
            reason: 'copilot reject attempt',
            dossierHash: h,
          },
          ctxOf(w.qa, ['QA_MANAGER'], 'COPILOT'),
        ),
      ),
    ).toBe('E_RESERVED_HUMAN_ONLY');
    expect(await codeOf(decideQ({ qa: await newOrg('X') }, 'qa.rejectQuarantine', r, h))).toBe(
      'E_NOT_FOUND',
    );
    expect(await codeOf(decideQ(w, 'qa.rejectQuarantine', r, h, 'Mould found on recheck'))).toBe(
      'OK',
    );
    expect((await prisma.lot.findUniqueOrThrow({ where: { id: q } })).status).toBe('REJECTED');
    expect(
      await codeOf(
        decideQ(
          w,
          'qa.rejectQuarantine',
          { ...r, rowVersion: r.rowVersion + 1 },
          h,
          'Mould found on recheck',
        ),
      ),
    ).not.toBe('OK');
  });

  it('R13: the lot’s declarer cannot release it, even with new evidence', async () => {
    const proc = await newOrg('Processor');
    const lab = await newOrg('Lab', ['LAB']);
    await partner(proc, lab);
    const declarer = await colleague(proc, ['QA_MANAGER', 'COLLECTOR']);
    const l = await lot(declarer, mat, 10_000n);
    const spec = await specVersion(proc, mat);
    await signedResults(proc, lab, l.id, spec.versionId);
    await prisma.lot.update({ where: { id: l.id }, data: { status: 'QUARANTINED' } });
    const r = (
      await runCommand(
        'qa.openReview',
        { lotId: l.id, specVersionId: spec.versionId },
        asQa(declarer),
      )
    ).data as QaReviewDTO;
    await runCommand(
      'evidence.upload',
      { linkedType: 'LOT', linkedId: l.id, fileName: 'new.pdf', bytes: PDF() },
      ctxOf(proc),
    );
    const h = (
      (await runQuery('qa.dossier', { reviewId: r.id }, asQa(declarer))).data as DossierDTO
    ).hash;
    expect(
      await codeOf(
        runCommand(
          'qa.releaseQuarantine',
          {
            reviewId: r.id,
            expectedRowVersion: r.rowVersion,
            reason: 'releasing my own lot',
            dossierHash: h,
          },
          asQa(declarer),
        ),
      ),
    ).toBe('E_SOD_CREATOR_DECIDES');
  });
});

describe('qa.queue + qa.summary (screen 19)', () => {
  type Queue = { items: QaQueueRow[]; nextCursor: string | null; total: number };
  const queue = async (
    a: Actor,
    tab = 'all',
    roles: Parameters<typeof ctxOf>[1] = ['QA_MANAGER'],
  ) => (await runQuery('qa.queue', { tab }, ctxOf(a, roles))).data as Queue;
  const summary = async (a: Actor) =>
    (await runQuery('qa.summary', {}, asQa(a))).data as QaSummaryOutput;

  it('lists signed results nobody reviewed yet, then the review once opened and decided', async () => {
    const w = await received();
    let q = await queue(w.qa);
    expect(q.total).toBe(1);
    expect(q.items[0]).toMatchObject({
      state: 'AWAITING',
      review: null,
      lot: { id: w.lotId },
      kind: 'DISPOSITION',
      qtyUnderReview: { qtyKg: '179.500' },
      verdict: 'PASS',
      specVersion: { id: w.spec.versionId },
      testOrder: { code: w.order.code },
      viewerIsCreator: false,
    });
    expect(await summary(w.qa)).toMatchObject({
      awaiting: 1,
      open: 0,
      decided: 0,
      failing: 0,
      pending: { qtyKg: '179.500' },
    });

    const r = await open(w);
    q = await queue(w.qa);
    expect(q.items.map((i) => [i.state, i.review?.code])).toEqual([['OPEN', r.code]]);
    expect((await queue(w.qa, 'awaiting')).items).toEqual([]);
    expect((await queue(w.qa, 'open')).total).toBe(1);
    expect(await summary(w.qa)).toMatchObject({ awaiting: 0, open: 1 });

    expect((await decide(w, r, [{ kind: 'ACCEPT', qtyKg: '179.5' }])).ok).toBe(true);
    const decided = await queue(w.qa, 'decided');
    expect(decided.items[0]).toMatchObject({
      state: 'DECIDED',
      outcome: [{ kind: 'ACCEPT', qtyKg: '179.500' }],
    });
    expect(await summary(w.qa)).toMatchObject({
      awaiting: 0,
      open: 0,
      decided: 1,
      decidedThisMonth: 1,
    });
  });

  it('counts failing results; tab counts equal what each tab lists; pages by offset', async () => {
    const proc = await newOrg('Processor');
    const lab = await newOrg('Lab', ['LAB']);
    await partner(proc, lab);
    const qa = await colleague(proc, ['QA_MANAGER']);
    const spec = await specVersion(proc, mat);
    for (const pb of ['14.2', '1.1', '2.0']) {
      const l = await lot(proc, mat, 50_000n);
      await signedResults(proc, lab, l.id, spec.versionId, pb);
    }
    const s = await summary(qa);
    expect(s).toMatchObject({ awaiting: 3, failing: 1 });
    const first = (await runQuery('qa.queue', { limit: 2 }, asQa(qa))).data as Queue;
    expect([first.items.length, first.total, first.nextCursor]).toEqual([2, 3, '2']);
    const rest = (await runQuery('qa.queue', { limit: 2, cursor: '2' }, asQa(qa))).data as Queue;
    expect([rest.items.length, rest.nextCursor]).toEqual([1, null]);
    expect(new Set([...first.items, ...rest.items].map((i) => i.key)).size).toBe(3);
    expect((await queue(qa, 'awaiting')).total).toBe(s.awaiting);
  });

  it('R12: another organisation sees none of it', async () => {
    const w = await received();
    await open(w);
    const other = await newOrg('Other');
    expect((await queue(other)).total).toBe(0);
    expect((await queue(w.collector)).items.filter((i) => i.lot.id === w.lotId)).toEqual([]);
  });

  it('R13: the lot creator sees viewerIsCreator in the queue and the dossier; the hash is the same for everyone', async () => {
    const proc = await newOrg('Processor');
    const lab = await newOrg('Lab', ['LAB']);
    await partner(proc, lab);
    const qa = await colleague(proc, ['QA_MANAGER']);
    const spec = await specVersion(proc, mat);
    const l = await lot(proc, mat, 40_000n); // declared and submitted by proc's founder
    await signedResults(proc, lab, l.id, spec.versionId);
    const asCreator = await queue(proc);
    expect(asCreator.items[0]?.viewerIsCreator).toBe(true);
    expect((await queue(qa)).items[0]?.viewerIsCreator).toBe(false);

    const r = (
      await runCommand('qa.openReview', { lotId: l.id, specVersionId: spec.versionId }, asQa(qa))
    ).data as QaReviewDTO;
    const byCreator = (await runQuery('qa.dossier', { reviewId: r.id }, asQa(proc)))
      .data as DossierDTO;
    const byQa = (await runQuery('qa.dossier', { reviewId: r.id }, asQa(qa))).data as DossierDTO;
    expect([byCreator.viewerIsCreator, byQa.viewerIsCreator]).toEqual([true, false]);
    expect(byCreator.kind).toBe('DISPOSITION');
    expect(byCreator.hash).toBe(byQa.hash);
  });
});

describe('qa.queue review findings (09c)', () => {
  const queue = async (a: Actor) =>
    (await runQuery('qa.queue', {}, ctxOf(a, ['QA_MANAGER']))).data as {
      items: QaQueueRow[];
      total: number;
    };

  it('a lot tested against two spec versions is awaiting once, its quantity counted once', async () => {
    const proc = await newOrg('Processor');
    const lab = await newOrg('Lab', ['LAB']);
    await partner(proc, lab);
    const qa = await colleague(proc, ['QA_MANAGER']);
    const l = await lot(proc, mat, 60_000n);
    const v1 = await specVersion(proc, mat);
    const v2 = await specVersion(proc, mat);
    await signedResults(proc, lab, l.id, v1.versionId);
    await signedResults(proc, lab, l.id, v2.versionId);
    const q = await queue(qa);
    expect(q.items.filter((i) => i.lot.id === l.id)).toHaveLength(1);
    const s = (await runQuery('qa.summary', {}, asQa(qa))).data as QaSummaryOutput;
    expect(s.awaiting).toBe(1);
    expect(s.pending.qtyKg).toBe('59.000');
  });

  it('a lot whose signed results were already decided does not come back as awaiting', async () => {
    const w = await received();
    const r = await open(w);
    // Partial disposition: the reviewed quantity is split; the lot itself is not ACTIVE afterwards,
    // so simulate the dangerous case directly: decide, then put the lot back to ACTIVE.
    expect((await decide(w, r, [{ kind: 'ACCEPT', qtyKg: '179.5' }])).ok).toBe(true);
    await prisma.lot.update({ where: { id: w.lotId }, data: { status: 'ACTIVE', qtyG: 1_000n } });
    expect(
      (await queue(w.qa)).items.some((i) => i.state === 'AWAITING' && i.lot.id === w.lotId),
    ).toBe(false);
    // New signed results after the decision make it awaiting again.
    await signedResults(w.proc, w.lab, w.lotId, w.spec.versionId);
    expect(
      (await queue(w.qa)).items.some((i) => i.state === 'AWAITING' && i.lot.id === w.lotId),
    ).toBe(true);
  });
});
