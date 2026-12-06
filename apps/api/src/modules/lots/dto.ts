// Lot DTO mapping (P22 step 3): qtyG as a BigInt-safe string AND qtyKg with 3 decimals.
import { gramsToKgString, toPublicLot, type LotDTO, type LotView } from '@herbproof/shared';

import type { Prisma } from '../../generated/prisma/client.js';

export const lotInclude = {
  material: { select: { id: true, botanicalName: true, plantPart: true, commonNames: true } },
  holderOrg: { select: { id: true, name: true } },
  originOrg: { select: { id: true, name: true } },
  site: true,
  flags: { where: { status: 'OPEN' }, select: { id: true }, take: 1 },
} as const satisfies Prisma.LotInclude;

export type LotWithRefs = Prisma.LotGetPayload<{ include: typeof lotInclude }>;

/** SDD §9.2: RECALLED if recalled_at is set, else UNDER_INVESTIGATION if any OPEN flag, else NONE. */
export function deriveAlert(lot: {
  recalledAt: Date | null;
  flags: { id: string }[];
}): LotDTO['alert'] {
  if (lot.recalledAt) return 'RECALLED';
  return lot.flags.length > 0 ? 'UNDER_INVESTIGATION' : 'NONE';
}

/** The declaring org's own view (personal data included). Only for the origin org. */
export function toLotDTO(lot: LotWithRefs): LotDTO {
  return {
    view: 'OWN',
    id: lot.id,
    code: lot.code,
    status: lot.status,
    alert: deriveAlert(lot),
    originType: lot.originType,
    material: lot.material,
    form: lot.form,
    qtyG: lot.qtyG.toString(),
    qtyKg: gramsToKgString(lot.qtyG),
    initialQtyG: lot.initialQtyG.toString(),
    initialQtyKg: gramsToKgString(lot.initialQtyG),
    holderOrg: lot.holderOrg,
    originOrg: lot.originOrg,
    site: lot.site
      ? {
          id: lot.site.id,
          name: lot.site.name,
          type: lot.site.type,
          district: lot.site.district,
          state: lot.site.state,
        }
      : null,
    cultivation: lot.site?.type ?? null,
    harvestDate: lot.harvestDate ? lot.harvestDate.toISOString().slice(0, 10) : null,
    packageCount: lot.packageCount,
    packageType: lot.packageType,
    collectorNames: lot.collectorNames,
    notes: lot.notes,
    declaredBy: lot.declaredBy,
    submittedAt: lot.submittedAt?.toISOString() ?? null,
    rowVersion: lot.rowVersion,
    createdAt: lot.createdAt.toISOString(),
    updatedAt: lot.updatedAt.toISOString(),
  };
}

/**
 * What a viewer may see: the own view for the declaring (origin) org, otherwise the strict public
 * view: no collector names, notes, site name or coordinates (SDD §4.4, §17).
 */
/** The strict public view (PublicLotDTO), whoever asks: the only lot shape the passport may use. */
export function toPublicLotView(lot: LotWithRefs) {
  return toPublicLot({ ...lot, alert: deriveAlert(lot) });
}

export function toLotView(lot: LotWithRefs, viewerOrgId: string): LotView {
  if (lot.originOrgId === viewerOrgId) return toLotDTO(lot);
  return toPublicLot({ ...lot, alert: deriveAlert(lot) });
}

export const toDate = (ymd: string): Date => new Date(`${ymd}T00:00:00Z`);
export const fromDate = (d: Date | null): string | null =>
  d ? d.toISOString().slice(0, 10) : null;
