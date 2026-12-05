// Lot DTO mapping (P22 step 3): qtyG as a BigInt-safe string AND qtyKg with 3 decimals.
import { gramsToKgString, toPublicSite, type LotDTO } from '@herbproof/shared';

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

export function toLotDTO(lot: LotWithRefs, viewerOrgId: string): LotDTO {
  const ownSite = lot.originOrgId === viewerOrgId;
  const site = lot.site
    ? ownSite
      ? {
          id: lot.site.id,
          name: lot.site.name,
          type: lot.site.type,
          district: lot.site.district,
          state: lot.site.state,
        }
      : // Other orgs see the site only at its public precision (SDD §4.4, §17): no id, name or coordinates.
        { id: null, name: null, ...toPublicSite(lot.site) }
    : null;
  return {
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
    site,
    cultivation: lot.site?.type ?? null,
    harvestDate: lot.harvestDate ? lot.harvestDate.toISOString().slice(0, 10) : null,
    packageCount: lot.packageCount,
    packageType: lot.packageType,
    collectorNames: ownSite ? lot.collectorNames : [],
    notes: ownSite ? lot.notes : null,
    declaredBy: lot.declaredBy,
    submittedAt: lot.submittedAt?.toISOString() ?? null,
    rowVersion: lot.rowVersion,
    createdAt: lot.createdAt.toISOString(),
    updatedAt: lot.updatedAt.toISOString(),
  };
}

export const toDate = (ymd: string): Date => new Date(`${ymd}T00:00:00Z`);
export const fromDate = (d: Date | null): string | null =>
  d ? d.toISOString().slice(0, 10) : null;
