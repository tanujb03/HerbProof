// QA reviews, dossier, disposition (SDD §9.2 qa_review/disposition_allocation, §13.3, R5, R13).
import { z } from 'zod';

import { DispositionKind, PlantPart, QaReviewStatus } from '../enums.js';

import { EvaluationDTO, Overall, ResultDTO } from './lab.js';
import { LotView, QtyKg } from './lots.js';
import { PublicSiteDTO } from './sites.js';
import { TransferDTO } from './transfers.js';

const reason = z.string().trim().min(10).max(2000);
const Kind = z.enum(DispositionKind);

export const QaOpenReviewInput = z.object({
  lotId: z.uuid(),
  /** The spec version pinned on a SIGNED test order of one of this lot's samples. */
  specVersionId: z.uuid(),
  /** Defaults to the lot's whole quantity. */
  qtyUnderReviewKg: QtyKg.optional(),
});

export const QaDecideInput = z
  .object({
    reviewId: z.uuid(),
    expectedRowVersion: z.number().int().positive(),
    reason,
    allocations: z
      .array(z.object({ kind: Kind, qtyKg: QtyKg }))
      .min(1)
      .max(3),
    /** The dossier hash the decider saw (optional read-back; a changed dossier is refused). */
    dossierHash: z
      .string()
      .regex(/^[0-9a-f]{64}$/)
      .optional(),
  })
  .superRefine((v, ctx) => {
    const kinds = v.allocations.map((a) => a.kind);
    if (new Set(kinds).size !== kinds.length) {
      ctx.addIssue({ code: 'custom', path: ['allocations'], message: 'Use each kind once.' });
    }
  });

/**
 * Release or reject a quarantined lot (SDD §13.3, v1.4.3): the decision of a QA review opened on
 * that lot, with its own dossier hash (required read-back) and a reason. Release also needs new
 * evidence or newly signed results since the quarantine decision.
 */
export const QaQuarantineDecisionInput = z.object({
  reviewId: z.uuid(),
  expectedRowVersion: z.number().int().positive(),
  reason,
  dossierHash: z.string().regex(/^[0-9a-f]{64}$/),
});
export const QaReviewRef = z.object({ reviewId: z.uuid() });
export const QaListInput = z.object({
  status: z.enum(QaReviewStatus).optional(),
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

const Qty = { qtyG: z.string(), qtyKg: z.string() };

export const QaReviewDTO = z.object({
  id: z.uuid(),
  code: z.string(),
  status: z.enum(QaReviewStatus),
  lot: z.object({
    id: z.uuid(),
    code: z.string().nullable(),
    botanicalName: z.string(),
    plantPart: z.enum(PlantPart),
  }),
  qtyUnderReview: z.object(Qty),
  specVersion: z.object({ id: z.uuid(), version: z.number().int(), specName: z.string() }),
  transferId: z.uuid().nullable(),
  decidedAt: z.string().nullable(),
  decisionReason: z.string().nullable(),
  dossierSnapshotHash: z.string().nullable(),
  rowVersion: z.number().int(),
  allocations: z.array(
    z.object({
      kind: Kind,
      ...Qty,
      childLotId: z.uuid(),
      childLotCode: z.string().nullable(),
    }),
  ),
});
export type QaReviewDTO = z.infer<typeof QaReviewDTO>;
export const QaListOutput = z.object({
  items: z.array(QaReviewDTO),
  nextCursor: z.string().nullable(),
});

export const DossierDTO = z.object({
  review: QaReviewDTO,
  lot: LotView,
  quantities: z.object({
    declared: z.object(Qty),
    current: z.object(Qty),
    underReview: z.object(Qty),
    /** The transfer that brought the lot here, if any. */
    received: z
      .object({
        transferCode: z.string(),
        dispatchedKg: z.string(),
        receivedKg: z.string().nullable(),
        damagedKg: z.string().nullable(),
        shortageKg: z.string().nullable(),
      })
      .nullable(),
  }),
  transfers: z.array(TransferDTO),
  sample: z.object({ id: z.uuid(), code: z.string(), qtyKg: z.string(), takenAt: z.string() }),
  testOrder: z.object({
    id: z.uuid(),
    code: z.string(),
    labOrgName: z.string(),
    requestingOrgName: z.string(),
  }),
  resultSet: z.object({
    id: z.uuid(),
    version: z.number().int(),
    signedAt: z.string().nullable(),
    signedByName: z.string().nullable(),
    submittedByName: z.string().nullable(),
    results: z.array(ResultDTO),
  }),
  evaluation: EvaluationDTO,
  origins: z.array(
    z.object({
      lotId: z.uuid(),
      code: z.string().nullable(),
      botanicalName: z.string(),
      originOrgName: z.string(),
      site: PublicSiteDTO.nullable(),
      /** Share of the reviewed lot that came from this source, in percent, 1 decimal. */
      sharePct: z.string(),
    }),
  ),
  evidence: z.array(
    z.object({
      id: z.uuid(),
      fileName: z.string(),
      mime: z.string(),
      sizeBytes: z.number().int(),
      sha256: z.string(),
      linkedType: z.string(),
      createdAt: z.string(),
    }),
  ),
  /** sha256 of the canonical JSON of everything above except the review's decision fields. */
  hash: z.string(),
  /** Not hashed: a disposition of an ACTIVE lot, or the release/reject of a quarantined one. */
  kind: z.enum(['DISPOSITION', 'QUARANTINE']),
  /** Not hashed. R13: the viewer created, submitted or produced this lot: they can't decide it. */
  viewerIsCreator: z.boolean(),
});
export type DossierDTO = z.infer<typeof DossierDTO>;

/**
 * The QA queue (screen 19): lots with signed results that nobody has reviewed yet ("awaiting"),
 * then reviews (open first, then decided), each with its overall verdict on the pinned spec. Paged
 * by offset (the cursor is the next offset as a string).
 */
export const QaQueueTab = z.enum(['all', 'awaiting', 'open', 'decided']);
export const QaQueueInput = z.object({
  tab: QaQueueTab.default('all'),
  cursor: z.string().regex(/^\d+$/).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(12),
});

export const QaQueueRow = z.object({
  /** Stable row key: the review id, or `lot:<lotId>:<specVersionId>` for an awaiting row. */
  key: z.string(),
  state: z.enum(['AWAITING', 'OPEN', 'DECIDED', 'CANCELLED']),
  review: z.object({ id: z.uuid(), code: z.string(), rowVersion: z.number().int() }).nullable(),
  lot: z.object({
    id: z.uuid(),
    code: z.string().nullable(),
    commonName: z.string().nullable(),
    botanicalName: z.string(),
    plantPart: z.enum(PlantPart),
    status: z.string(),
  }),
  /** Kind of review: a disposition of an ACTIVE lot, or the release/reject of a quarantined one. */
  kind: z.enum(['DISPOSITION', 'QUARANTINE']),
  qtyUnderReview: z.object(Qty),
  verdict: Overall.nullable(),
  specVersion: z.object({ id: z.uuid(), version: z.number().int(), specName: z.string() }),
  testOrder: z.object({ code: z.string(), labName: z.string() }).nullable(),
  signedAt: z.string().nullable(),
  decidedAt: z.string().nullable(),
  outcome: z.array(z.object({ kind: Kind, ...Qty })),
  /** R13: the viewer declared, submitted or produced this lot (or an input of it): can't decide. */
  viewerIsCreator: z.boolean(),
});
export type QaQueueRow = z.infer<typeof QaQueueRow>;

export const QaQueueOutput = z.object({
  items: z.array(QaQueueRow),
  nextCursor: z.string().nullable(),
  total: z.number().int(),
});

export const QaSummaryOutput = z.object({
  awaiting: z.number().int(),
  open: z.number().int(),
  /** Decided or cancelled reviews (the Decided tab). */
  decided: z.number().int(),
  decidedThisMonth: z.number().int(),
  /** Awaiting + open rows whose results FAIL the pinned spec. */
  failing: z.number().int(),
  /** Quantity waiting for a decision (awaiting + open), integer grams and kg. */
  pending: z.object(Qty),
});
export type QaSummaryOutput = z.infer<typeof QaSummaryOutput>;
