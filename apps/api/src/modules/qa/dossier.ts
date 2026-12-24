// The QA dossier (SDD §13.3, P45): everything a QA manager decides on, in one read, and its hash.
// The hash covers the evidence, not the decision fields, so it is stable while the dossier is unchanged.
import { gramsToKgString, toPublicSite, type DossierDTO } from '@herbproof/shared';

import { canonicalJson, sha256Hex } from '../../core/canonical.js';
import { AppError } from '../../core/errors/AppError.js';
import { testOrderInclude, toTestOrderDTO } from '../lab/dto.js';
import { evaluate } from '../lab/evaluator.js';
import { resultSetInclude, toResultSetDTO } from '../lab/resultSets.js';
import { creatorsOf, testedChain, upstreamEdges } from '../lineage/service.js';
import { toPercent, upstreamShares } from '../lineage/shares.js';
import { lotInclude, toLotView } from '../lots/dto.js';
import { toTransferDTO, transferInclude } from '../transfers/dto.js';

import { reviewInclude, toQaReviewDTO } from './dto.js';

import type { Ctx, Db } from '../../core/command/types.js';
import type { Tx } from '../../db/tx.js';

const qty = (g: bigint) => ({ qtyG: g.toString(), qtyKg: gramsToKgString(g) });
const kgOrNull = (g: bigint | null) => (g === null ? null : gramsToKgString(g));

/** The latest SIGNED result set pinned to `specVersionId`, on a sample of this lot or of the lot it is a portion of. */
export async function signedSetFor(db: Db | Tx, lotId: string, specVersionId: string) {
  // A split or disposed portion (e.g. a quarantined child lot) is described by its parent's tests.
  const chain = await testedChain(db, lotId);
  return db.resultSet.findFirst({
    where: { status: 'SIGNED', testOrder: { specVersionId, sample: { lotId: { in: chain } } } },
    orderBy: [{ testOrderId: 'desc' }, { version: 'desc' }],
    include: { ...resultSetInclude, submitter: { select: { name: true } } },
  });
}

export async function buildDossier(db: Db | Tx, ctx: Ctx, reviewId: string): Promise<DossierDTO> {
  const review = await db.qaReview.findUnique({ where: { id: reviewId }, include: reviewInclude });
  if (!review || review.orgId !== ctx.orgId)
    throw new AppError('E_NOT_FOUND', { message: 'QA review not found.' });

  const lot = await db.lot.findUniqueOrThrow({ where: { id: review.lotId }, include: lotInclude });
  const rs = await signedSetFor(db, lot.id, review.specVersionId);
  if (!rs)
    throw new AppError('E_VALIDATION', {
      message: 'The signed results for this review are no longer available.',
    });
  const order = await db.testOrder.findUniqueOrThrow({
    where: { id: rs.testOrderId },
    include: testOrderInclude,
  });
  const orderDto = toTestOrderDTO(order, ctx.orgId);
  const resultDto = toResultSetDTO(rs, ctx.orgId);

  // R9: judged on the version pinned on the order (= the review's version).
  const pinned = orderDto.spec;
  const evaluation = {
    ...evaluate(
      { specVersionId: pinned.id, version: pinned.version, parameters: pinned.parameters },
      resultDto.results,
    ),
    specVersion: pinned.version,
    resultSetId: rs.id,
    resultSetVersion: rs.version,
    source: 'SIGNED' as const,
  };

  // Transfers of this lot that the reviewing org was a party to (never other orgs' custody, R12).
  const transfers = await db.transfer.findMany({
    where: { lotId: lot.id, OR: [{ fromOrgId: ctx.orgId }, { toOrgId: ctx.orgId }] },
    orderBy: { id: 'asc' },
    include: transferInclude,
  });
  const received = review.transferId
    ? transfers.find((t) => t.id === review.transferId)
    : undefined;

  // Origins: SOURCE lots this lot came from, with their share of it (exact, rounded for display).
  const edges = await upstreamEdges(db, lot.id);
  const shares = upstreamShares(lot.id, edges);
  const sources = await db.lot.findMany({
    where: { id: { in: [...shares.keys()] }, originType: 'SOURCE' },
    include: {
      material: { select: { botanicalName: true } },
      originOrg: { select: { name: true } },
      site: true,
    },
  });
  const origins = sources
    .map((s) => ({
      lotId: s.id,
      code: s.code,
      botanicalName: s.material.botanicalName,
      originOrgName: s.originOrg.name,
      site: s.site ? toPublicSite(s.site) : null,
      share: shares.get(s.id) ?? 0n,
    }))
    .filter((o) => o.share > 0n)
    .sort(
      (a, b) =>
        (b.share > a.share ? 1 : b.share < a.share ? -1 : 0) ||
        (a.code ?? '').localeCompare(b.code ?? ''),
    )
    .map(({ share, ...o }) => ({ ...o, sharePct: toPercent(share) }));

  const evidence = await db.evidence.findMany({
    where: {
      OR: [
        { linkedType: 'LOT', linkedId: lot.id },
        { linkedType: 'TRANSFER', linkedId: { in: transfers.map((t) => t.id) } },
        { linkedType: 'QA_REVIEW', linkedId: review.id },
        ...(rs.coaEvidenceId ? [{ id: rs.coaEvidenceId }] : []),
      ],
    },
    orderBy: { id: 'asc' },
  });

  const content = {
    lot: toLotView(lot, ctx.orgId),
    quantities: {
      declared: qty(lot.initialQtyG),
      current: qty(lot.qtyG),
      underReview: qty(review.qtyUnderReviewG),
      received: received
        ? {
            transferCode: received.code,
            dispatchedKg: gramsToKgString(received.dispatchedG),
            receivedKg: kgOrNull(received.receivedG),
            damagedKg: kgOrNull(received.damagedG),
            shortageKg: kgOrNull(received.shortageG),
          }
        : null,
    },
    transfers: transfers.map((t) => toTransferDTO(t, ctx.orgId)),
    sample: {
      id: order.sample.id,
      code: order.sample.code,
      qtyKg: gramsToKgString(order.sample.qtyG),
      takenAt: order.sample.takenAt.toISOString(),
    },
    testOrder: {
      id: order.id,
      code: order.code,
      labOrgName: order.labOrg.name,
      requestingOrgName: order.requestingOrg.name,
    },
    resultSet: {
      id: rs.id,
      version: rs.version,
      signedAt: rs.signedAt?.toISOString() ?? null,
      signedByName: rs.signer?.name ?? null,
      submittedByName: rs.submitter?.name ?? null,
      results: resultDto.results,
    },
    evaluation,
    origins,
    evidence: evidence.map((e) => ({
      id: e.id,
      fileName: e.fileName,
      mime: e.mime,
      sizeBytes: e.sizeBytes,
      sha256: e.sha256,
      linkedType: e.linkedType,
      createdAt: e.createdAt.toISOString(),
    })),
  };
  const reviewDto = toQaReviewDTO(review);
  // The hash covers what is being reviewed, not the review's own decision fields: re-reading an
  // unchanged dossier gives the same hash, and qa.decide stores the hash of the dossier it decided on.
  const reviewed = {
    id: review.id,
    code: review.code,
    qtyUnderReview: reviewDto.qtyUnderReview,
    specVersion: reviewDto.specVersion,
  };
  const hash = sha256Hex(canonicalJson({ reviewed, ...content }));
  // About the viewer and the review's kind: outside the hash (the hash is the same for everyone).
  const kind =
    review.allocations.length === 0 &&
    (review.status !== 'OPEN' || (lot.status === 'QUARANTINED' && lot.recalledAt === null))
      ? ('QUARANTINE' as const)
      : ('DISPOSITION' as const);
  const viewerIsCreator = (await creatorsOf(db, lot.id)).has(ctx.user.id);
  return { review: reviewDto, ...content, hash, kind, viewerIsCreator };
}
