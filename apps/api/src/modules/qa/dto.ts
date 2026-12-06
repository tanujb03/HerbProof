// QA review DTO (SDD §9.2 qa_review, disposition_allocation).
import { gramsToKgString, type QaReviewDTO } from '@herbproof/shared';

import type { Prisma } from '../../generated/prisma/client.js';

export const reviewInclude = {
  lot: {
    select: {
      id: true,
      code: true,
      material: { select: { botanicalName: true, plantPart: true } },
    },
  },
  specVersion: { select: { id: true, version: true, spec: { select: { name: true } } } },
  allocations: { include: { childLot: { select: { code: true } } }, orderBy: { kind: 'asc' } },
} satisfies Prisma.QaReviewInclude;
export type ReviewRow = Prisma.QaReviewGetPayload<{ include: typeof reviewInclude }>;

const qty = (g: bigint) => ({ qtyG: g.toString(), qtyKg: gramsToKgString(g) });

export function toQaReviewDTO(r: ReviewRow): QaReviewDTO {
  return {
    id: r.id,
    code: r.code,
    status: r.status,
    lot: {
      id: r.lot.id,
      code: r.lot.code,
      botanicalName: r.lot.material.botanicalName,
      plantPart: r.lot.material.plantPart,
    },
    qtyUnderReview: qty(r.qtyUnderReviewG),
    specVersion: {
      id: r.specVersion.id,
      version: r.specVersion.version,
      specName: r.specVersion.spec.name,
    },
    transferId: r.transferId,
    decidedAt: r.decidedAt?.toISOString() ?? null,
    decisionReason: r.decisionReason,
    dossierSnapshotHash: r.dossierSnapshotHash,
    rowVersion: r.rowVersion,
    allocations: r.allocations.map((a) => ({
      kind: a.kind,
      ...qty(a.qtyG),
      childLotId: a.childLotId,
      childLotCode: a.childLot.code,
    })),
  };
}
