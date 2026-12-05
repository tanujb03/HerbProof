// Transfer DTO (SDD §9.2 transfer). Both parties see the same record; only codes, material and
// org names cross the org boundary (no collector names, notes or coordinates; see toPublicLot).
import { gramsToKgString, type TransferDTO } from '@herbproof/shared';

import type { Prisma } from '../../generated/prisma/client.js';

export const transferInclude = {
  lot: {
    select: {
      id: true,
      code: true,
      form: true,
      material: { select: { botanicalName: true, plantPart: true } },
    },
  },
  fromOrg: { select: { id: true, name: true } },
  toOrg: { select: { id: true, name: true } },
} satisfies Prisma.TransferInclude;

export type TransferRow = Prisma.TransferGetPayload<{ include: typeof transferInclude }>;

const qty = (g: bigint | null) => ({
  g: g === null ? null : g.toString(),
  kg: g === null ? null : gramsToKgString(g),
});

export function toTransferDTO(t: TransferRow, viewerOrgId: string): TransferDTO {
  return {
    id: t.id,
    code: t.code,
    status: t.status,
    direction: t.fromOrgId === viewerOrgId ? 'OUTGOING' : 'INCOMING',
    lot: {
      id: t.lot.id,
      code: t.lot.code,
      botanicalName: t.lot.material.botanicalName,
      plantPart: t.lot.material.plantPart,
      form: t.lot.form,
    },
    fromOrg: t.fromOrg,
    toOrg: t.toOrg,
    dispatchedG: t.dispatchedG.toString(),
    dispatchedKg: gramsToKgString(t.dispatchedG),
    received: qty(t.receivedG),
    damaged: qty(t.damagedG),
    shortage: qty(t.shortageG),
    carrierRef: t.carrierRef,
    conditionNote: t.conditionNote,
    dispatchedAt: t.dispatchedAt.toISOString(),
    receivedAt: t.receivedAt?.toISOString() ?? null,
  };
}
