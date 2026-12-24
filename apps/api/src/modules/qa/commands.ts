// QA commands (SDD §13.3; R5, R13): open a review, decide (RESERVED) into child lots, release or
// reject a quarantined lot (RESERVED). The quantity rules are the ledger's planDispose.

import {
  QaDecideInput,
  QaOpenReviewInput,
  QaQuarantineDecisionInput,
  QaReviewDTO,
  gramsToKgString,
} from '@herbproof/shared';

import { roles } from '../../core/authz/roles.js';
import { newId, now } from '../../core/clock.js';
import { defineCommand } from '../../core/command/defineCommand.js';
import { AppError } from '../../core/errors/AppError.js';
import { notify } from '../../core/notify/notify.js';
import { inOrder } from '../../db/inOrder.js';
import { invalidateLineage } from '../lineage/cache.js';
import { creatorsOf, testedChain } from '../lineage/service.js';
import { assertUsableLot, planDispose } from '../operations/ledger.js';
import { applyPlan, lockLots } from '../operations/service.js';

import { buildDossier, signedSetFor } from './dossier.js';
import { reviewInclude, toQaReviewDTO } from './dto.js';

import type { Ctx, Preview } from '../../core/command/types.js';
import type { Tx } from '../../db/tx.js';
import type { LotStatus } from '../../generated/prisma/enums.js';

const STATUS_BY_KIND: Record<'ACCEPT' | 'QUARANTINE' | 'REJECT', LotStatus> = {
  ACCEPT: 'ACTIVE',
  QUARANTINE: 'QUARANTINED',
  REJECT: 'REJECTED',
};
const kg = (g: bigint) => `${gramsToKgString(g)} kg`;

/** R13: whoever declared or submitted the lot (or any lot it came from) cannot decide on it. */
async function assertNotCreator(tx: Tx, ctx: Ctx, lotId: string): Promise<void> {
  if ((await creatorsOf(tx, lotId)).has(ctx.user.id)) throw new AppError('E_SOD_CREATOR_DECIDES');
}

const loadReview = (tx: Tx, id: string) =>
  tx.qaReview.findUniqueOrThrow({ where: { id }, include: reviewInclude });

export const qaOpenReview = defineCommand({
  name: 'qa.openReview',
  tier: 'WRITE',
  roles: roles('qa'),
  input: QaOpenReviewInput,
  output: QaReviewDTO,
  describe: {
    en: 'Open a QA review of a lot with signed lab results against a spec version',
    hi: 'हस्ताक्षरित लैब परिणामों वाले लॉट की QA समीक्षा खोलें',
    mr: 'स्वाक्षरी झालेल्या प्रयोगशाळा निकालांसह लॉटचे QA पुनरावलोकन सुरू करा',
  },
  criticalFields: ['lotId', 'specVersionId', 'qtyUnderReviewKg'],
  codes: () => ({ QA: 1 }),
  handler: async (ctx, input, tx, codes) => {
    const lot = (await lockLots(tx, ctx, [input.lotId])).get(input.lotId);
    if (!lot) throw new AppError('E_NOT_FOUND');
    if (lot.holderOrgId !== ctx.orgId) throw new AppError('E_NOT_HOLDER');
    // ACTIVE lots are reviewed for disposition; QUARANTINED lots for release or rejection (whole lot).
    const quarantined = lot.status === 'QUARANTINED' && lot.recalledAt === null;
    if (!quarantined) assertUsableLot(lot);
    if (
      quarantined &&
      input.qtyUnderReviewKg !== undefined &&
      input.qtyUnderReviewKg !== lot.qtyG
    ) {
      throw new AppError('E_VALIDATION', {
        message: 'A quarantine review covers the whole lot.',
        field: 'qtyUnderReviewKg',
      });
    }
    const underReview = input.qtyUnderReviewKg ?? lot.qtyG;
    if (underReview <= 0n || underReview > lot.qtyG) {
      throw new AppError('E_QTY_EXCEEDS_AVAILABLE', {
        details: { availableG: lot.qtyG.toString(), requestedG: underReview.toString() },
      });
    }
    const version = await tx.specVersion.findUnique({ where: { id: input.specVersionId } });
    if (version?.status !== 'APPROVED') throw new AppError('E_SPEC_NOT_APPROVED');
    if (!(await signedSetFor(tx, lot.id, version.id))) {
      throw new AppError('E_VALIDATION', {
        message: 'This lot has no signed lab results against that spec version.',
        field: 'specVersionId',
      });
    }
    const open = await tx.qaReview.findFirst({
      where: { lotId: lot.id, status: 'OPEN' },
      select: { code: true },
    });
    if (open)
      throw new AppError('E_CONFLICT_VERSION', {
        message: `Review ${open.code} is already open for this lot.`,
      });
    const received = await tx.transfer.findFirst({
      where: {
        lotId: lot.id,
        toOrgId: ctx.orgId,
        status: { in: ['RECEIVED', 'RECEIVED_WITH_DISCREPANCY'] },
      },
      orderBy: { id: 'desc' },
      select: { id: true },
    });
    const review = await tx.qaReview.create({
      data: {
        id: newId(),
        code: codes.take('QA'),
        lotId: lot.id,
        transferId: received?.id ?? null,
        orgId: ctx.orgId,
        qtyUnderReviewG: underReview,
        specVersionId: version.id,
        openedBy: ctx.user.id,
      },
      include: reviewInclude,
    });
    return toQaReviewDTO(review);
  },
  audit: (_input, out) => [{ entityType: 'QA_REVIEW', entityId: out.id, after: out }],
  copilot: { expose: true },
});

export const qaDecide = defineCommand({
  name: 'qa.decide',
  tier: 'RESERVED',
  roles: roles('qa'),
  input: QaDecideInput,
  output: QaReviewDTO,
  describe: {
    en: 'Decide a QA review: split the reviewed quantity into accepted, quarantined and rejected lots',
    hi: 'QA समीक्षा का निर्णय: समीक्षित मात्रा को स्वीकृत, क्वारंटीन और अस्वीकृत लॉट में बाँटें',
    mr: 'QA पुनरावलोकनाचा निर्णय: तपासलेले प्रमाण स्वीकृत, क्वारंटाईन आणि नाकारलेल्या लॉटमध्ये विभागा',
  },
  criticalFields: ['reviewId', 'allocations', 'reason'],
  codes: (input) => ({ OP: 1, LOT: input.allocations.length }),
  preview: async (ctx, input, tx): Promise<Preview> => {
    const review = await tx.qaReview.findUnique({
      where: { id: input.reviewId },
      include: reviewInclude,
    });
    if (!review || review.orgId !== ctx.orgId) throw new AppError('E_NOT_FOUND');
    const sum = input.allocations.reduce((a, x) => a + x.qtyKg, 0n);
    return {
      title: `Decide ${review.code} (${review.lot.code ?? ''})`,
      lines: [
        { label: 'Under review', value: kg(review.qtyUnderReviewG) },
        ...input.allocations.map((a) => ({ label: a.kind, value: kg(a.qtyKg) })),
        {
          label: 'Total',
          value: `${kg(sum)} ${sum === review.qtyUnderReviewG ? '✓' : '✗ must equal the quantity under review'}`,
        },
      ],
      effects: ['One child lot per allocation (accepted lots are ACTIVE)', 'The decision is final'],
    };
  },
  handler: async (ctx, input, tx, codes) => {
    const found = await tx.qaReview.findUnique({
      where: { id: input.reviewId },
      select: { orgId: true, lotId: true },
    });
    if (!found || found.orgId !== ctx.orgId)
      throw new AppError('E_NOT_FOUND', { message: 'QA review not found.' });
    const lots = await lockLots(tx, ctx, [found.lotId]);
    const lot = lots.get(found.lotId);
    if (!lot) throw new AppError('E_NOT_FOUND');
    await assertNotCreator(tx, ctx, lot.id);
    const review = await loadReview(tx, input.reviewId);
    if (review.status !== 'OPEN' || review.rowVersion !== input.expectedRowVersion) {
      throw new AppError('E_CONFLICT_VERSION', {
        message: 'This review was already decided or changed.',
      });
    }
    assertUsableLot(lot);

    const dossier = await buildDossier(tx, ctx, review.id);
    if (input.dossierHash && input.dossierHash !== dossier.hash) {
      throw new AppError('E_CONFLICT_VERSION', {
        message: 'The dossier changed since you opened it. Review it again.',
      });
    }
    // R5: Σ allocations = quantity under review, each > 0 (E_DISPOSITION_SUM).
    const plan = planDispose(
      ctx.orgId,
      lot,
      review.qtyUnderReviewG,
      input.allocations.map((a) => a.qtyKg),
    );
    const op = await applyPlan(tx, {
      ctx,
      codes,
      type: 'DISPOSE',
      plan,
      lots,
      output: { materialId: lot.materialId, form: lot.form },
      outputStatuses: input.allocations.map((a) => STATUS_BY_KIND[a.kind]),
      params: { qaReviewId: review.id },
      notes: input.reason,
    });
    await tx.dispositionAllocation.createMany({
      data: input.allocations.map((a, i) => ({
        id: newId(),
        qaReviewId: review.id,
        kind: a.kind,
        qtyG: a.qtyKg,
        childLotId: op.outputs[i]?.lotId ?? '',
      })),
    });
    const { count } = await tx.qaReview.updateMany({
      where: { id: review.id, status: 'OPEN', rowVersion: input.expectedRowVersion },
      data: {
        status: 'DECIDED',
        decidedBy: ctx.user.id,
        decidedAt: now(),
        decisionReason: input.reason,
        evaluationSnapshot: dossier.evaluation,
        dossierSnapshotHash: dossier.hash,
        rowVersion: { increment: 1 },
      },
    });
    if (count !== 1) throw new AppError('E_CONFLICT_VERSION');

    if (review.transferId) {
      const t = await tx.transfer.findUniqueOrThrow({
        where: { id: review.transferId },
        select: { fromOrgId: true },
      });
      await notify(tx, {
        orgId: t.fromOrgId,
        type: 'QA_DECIDED',
        entityType: 'LOT',
        entityId: lot.id,
        payload: {
          lotCode: lot.code,
          review: review.code,
          allocations: input.allocations.map((a) => ({
            kind: a.kind,
            qtyKg: gramsToKgString(a.qtyKg),
          })),
        },
      });
    }
    return toQaReviewDTO(await loadReview(tx, review.id));
  },
  audit: (_input, out) => [
    {
      entityType: 'QA_REVIEW',
      entityId: out.id,
      after: { status: out.status, hash: out.dossierSnapshotHash },
    },
    {
      entityType: 'LOT',
      entityId: out.lot.id,
      after: { disposedG: out.qtyUnderReview.qtyG, review: out.code },
    },
    ...out.allocations.map((a) => ({
      entityType: 'LOT',
      entityId: a.childLotId,
      after: { kind: a.kind, qtyG: a.qtyG, code: a.childLotCode },
    })),
  ],
  copilot: { expose: true },
});

/** When the lot entered quarantine: the QA disposition that created it, else its submission. */
async function quarantinedSince(tx: Tx, lot: { id: string }): Promise<Date> {
  const op = await tx.operation.findFirst({
    where: { type: 'DISPOSE', outputs: { some: { lotId: lot.id } } },
    orderBy: { performedAt: 'desc' },
    select: { performedAt: true },
  });
  if (op) return op.performedAt;
  const row = await tx.lot.findUniqueOrThrow({
    where: { id: lot.id },
    select: { submittedAt: true, updatedAt: true },
  });
  return row.submittedAt ?? row.updatedAt;
}

/** Evidence attached, or lab results signed, after `since` for this lot (or the lot it is a portion of). */
async function newSince(
  tx: Tx,
  lotId: string,
  reviewId: string,
  since: Date,
): Promise<{ evidence: number; results: number }> {
  const chain = await testedChain(tx, lotId);
  const [evidence, results] = await inOrder([
    tx.evidence.count({
      where: {
        createdAt: { gt: since },
        OR: [
          { linkedType: 'LOT', linkedId: lotId },
          { linkedType: 'QA_REVIEW', linkedId: reviewId },
        ],
      },
    }),
    tx.resultSet.count({
      where: {
        status: 'SIGNED',
        signedAt: { gt: since },
        testOrder: { sample: { lotId: { in: chain } } },
      },
    }),
  ]);
  return { evidence, results };
}

function quarantineCommand(name: 'qa.releaseQuarantine' | 'qa.rejectQuarantine', to: LotStatus) {
  const release = to === 'ACTIVE';
  return defineCommand({
    name,
    tier: 'RESERVED',
    roles: roles('qa'),
    input: QaQuarantineDecisionInput,
    output: QaReviewDTO,
    describe: release
      ? {
          en: 'Release a quarantined lot to ACTIVE through its QA review (needs new evidence or results)',
          hi: 'QA समीक्षा द्वारा क्वारंटीन लॉट को सक्रिय करें (नए साक्ष्य या परिणाम आवश्यक)',
          mr: 'QA पुनरावलोकनाद्वारे क्वारंटाईन लॉट सक्रिय करा (नवे पुरावे किंवा निकाल आवश्यक)',
        }
      : {
          en: 'Reject a quarantined lot through its QA review, with a reason',
          hi: 'QA समीक्षा द्वारा क्वारंटीन लॉट को कारण सहित अस्वीकार करें',
          mr: 'QA पुनरावलोकनाद्वारे क्वारंटाईन लॉट कारणासह नाकारा',
        },
    criticalFields: ['reviewId', 'reason', 'dossierHash'],
    handler: async (ctx, input, tx) => {
      const found = await tx.qaReview.findUnique({
        where: { id: input.reviewId },
        select: { orgId: true, lotId: true },
      });
      if (!found || found.orgId !== ctx.orgId)
        throw new AppError('E_NOT_FOUND', { message: 'QA review not found.' });
      const lot = (await lockLots(tx, ctx, [found.lotId])).get(found.lotId);
      if (!lot) throw new AppError('E_NOT_FOUND');
      if (lot.holderOrgId !== ctx.orgId) throw new AppError('E_NOT_HOLDER');
      if (lot.status !== 'QUARANTINED' || lot.recalledAt !== null) {
        throw new AppError('E_LOT_NOT_USABLE', {
          message: 'Only a quarantined lot can be released or rejected.',
        });
      }
      await assertNotCreator(tx, ctx, lot.id);
      const review = await loadReview(tx, input.reviewId);
      if (review.status !== 'OPEN' || review.rowVersion !== input.expectedRowVersion) {
        throw new AppError('E_CONFLICT_VERSION', {
          message: 'This review was already decided or changed.',
        });
      }
      // The decider confirms the exact dossier they reviewed (required here, unlike qa.decide).
      const dossier = await buildDossier(tx, ctx, review.id);
      if (input.dossierHash !== dossier.hash) {
        throw new AppError('E_CONFLICT_VERSION', {
          message: 'The dossier changed since you opened it. Review it again.',
        });
      }
      if (release) {
        // No one-click release: something must have been learned since the quarantine decision.
        const since = await quarantinedSince(tx, lot);
        const fresh = await newSince(tx, lot.id, review.id, since);
        if (fresh.evidence + fresh.results === 0) {
          throw new AppError('E_VALIDATION', {
            message:
              'Nothing new since the quarantine decision: attach new evidence or get new signed lab results first.',
            details: { quarantinedSince: since.toISOString() },
          });
        }
      }
      invalidateLineage(tx, [lot.id]);
      await tx.lot.update({
        where: { id: lot.id },
        data: { status: to, rowVersion: { increment: 1 } },
      });
      const { count } = await tx.qaReview.updateMany({
        where: { id: review.id, status: 'OPEN', rowVersion: input.expectedRowVersion },
        data: {
          status: 'DECIDED',
          decidedBy: ctx.user.id,
          decidedAt: now(),
          decisionReason: input.reason,
          evaluationSnapshot: dossier.evaluation,
          dossierSnapshotHash: dossier.hash,
          rowVersion: { increment: 1 },
        },
      });
      if (count !== 1) throw new AppError('E_CONFLICT_VERSION');
      return toQaReviewDTO(await loadReview(tx, review.id));
    },
    audit: (input, out) => [
      {
        entityType: 'QA_REVIEW',
        entityId: out.id,
        after: { status: out.status, hash: out.dossierSnapshotHash, outcome: to },
      },
      {
        entityType: 'LOT',
        entityId: out.lot.id,
        before: { status: 'QUARANTINED' },
        after: { status: to, reason: input.reason, review: out.code },
      },
    ],
    copilot: { expose: true },
  });
}

export const qaReleaseQuarantine = quarantineCommand('qa.releaseQuarantine', 'ACTIVE');
export const qaRejectQuarantine = quarantineCommand('qa.rejectQuarantine', 'REJECTED');
