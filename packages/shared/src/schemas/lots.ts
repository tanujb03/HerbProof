// Lots: draft → submit → amend, list/get/history (SDD §9.2 lot, §10, R3, R6).
import { z } from 'zod';

import { isFutureDateInIndia } from '../dates.js';
import { Form, LotStatus, OriginType, PlantPart, SiteType, Via } from '../enums.js';
import { kgToGrams } from '../units.js';

/** Quantity typed in kg (≤ 3 decimals), carried as exact integer grams. Must be > 0. */
export const QtyKg = z
  .union([z.string().trim(), z.number()])
  .transform((v, ctx) => {
    try {
      return kgToGrams(v);
    } catch (e) {
      ctx.addIssue({
        code: 'custom',
        message: e instanceof Error ? e.message : 'Invalid quantity.',
      });
      return z.NEVER;
    }
  })
  .refine((g) => g > 0n, { error: 'Quantity must be more than zero.' });

const HarvestDate = z.iso
  .date()
  .refine((d) => !isFutureDateInIndia(d), { error: 'The harvest date cannot be in the future.' });

const collectorNames = z.array(z.string().trim().min(1).max(80)).max(20);
const optionalText = (max: number) => z.string().trim().max(max);

export const LotCreateDraftInput = z.object({
  materialId: z.uuid(),
  form: z.enum(Form),
  qtyKg: QtyKg,
  packageCount: z.number().int().min(0).max(100_000).optional(),
  packageType: optionalText(60).optional(),
  siteId: z.uuid().optional(),
  harvestDate: HarvestDate.optional(),
  collectorNames: collectorNames.default([]),
  notes: optionalText(2000).optional(),
});

export const LotUpdateDraftInput = z.object({
  lotId: z.uuid(),
  expectedRowVersion: z.number().int().positive(),
  materialId: z.uuid().optional(),
  form: z.enum(Form).optional(),
  qtyKg: QtyKg.optional(),
  packageCount: z.number().int().min(0).max(100_000).nullable().optional(),
  packageType: optionalText(60).nullable().optional(),
  siteId: z.uuid().nullable().optional(),
  harvestDate: HarvestDate.nullable().optional(),
  collectorNames: collectorNames.optional(),
  notes: optionalText(2000).nullable().optional(),
});

export const LotRef = z.object({ lotId: z.uuid() });

/**
 * Submit echoes the critical values the person (or Copilot read-back) confirmed. The server checks
 * they equal the stored draft, so nothing different from what was seen can be submitted.
 */
export const LotSubmitInput = z.object({
  lotId: z.uuid(),
  expectedRowVersion: z.number().int().positive(),
  qtyKg: QtyKg,
  materialId: z.uuid(),
  siteId: z.uuid(),
  harvestDate: HarvestDate,
});

const QTY_KEYS = ['qtyKg', 'qtyG', 'qty', 'quantity', 'initialQtyG'];

/** Declaration fields only. Quantity is rejected with a specific message (R2: operations only). */
export const LotAmendInput = z
  .looseObject({
    lotId: z.uuid(),
    reason: z.string().trim().min(3).max(500),
    harvestDate: HarvestDate.optional(),
    siteId: z.uuid().optional(),
    collectorNames: collectorNames.optional(),
    notes: optionalText(2000).nullable().optional(),
  })
  .superRefine((v, ctx) => {
    for (const key of QTY_KEYS) {
      if (key in v) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: 'Quantity changes only through operations',
        });
      }
    }
    const fields = ['harvestDate', 'siteId', 'collectorNames', 'notes'] as const;
    if (!fields.some((f) => v[f] !== undefined)) {
      ctx.addIssue({ code: 'custom', message: 'Nothing to amend.' });
    }
  })
  .transform(({ lotId, reason, harvestDate, siteId, collectorNames: names, notes }) => ({
    lotId,
    reason,
    ...(harvestDate !== undefined && { harvestDate }),
    ...(siteId !== undefined && { siteId }),
    ...(names !== undefined && { collectorNames: names }),
    ...(notes !== undefined && { notes }),
  }));

export const LotAlert = z.enum(['NONE', 'UNDER_INVESTIGATION', 'RECALLED']);

const OrgRef = z.object({ id: z.uuid(), name: z.string() });

export const LotDTO = z.object({
  id: z.uuid(),
  code: z.string().nullable(),
  status: z.enum(LotStatus),
  alert: LotAlert,
  originType: z.enum(OriginType),
  material: z.object({
    id: z.uuid(),
    botanicalName: z.string(),
    plantPart: z.enum(PlantPart),
    commonNames: z.array(z.string()),
  }),
  form: z.enum(Form),
  /** Integer grams as a string (BigInt-safe) and the same amount in kg with 3 decimals. */
  qtyG: z.string(),
  qtyKg: z.string(),
  initialQtyG: z.string(),
  initialQtyKg: z.string(),
  holderOrg: OrgRef,
  originOrg: OrgRef,
  /** Full site for the origin org; for others only the public view (district/state). */
  site: z
    .object({
      id: z.uuid().nullable(),
      name: z.string().nullable(),
      type: z.enum(SiteType),
      district: z.string().nullable(),
      state: z.string(),
    })
    .nullable(),
  cultivation: z.enum(SiteType).nullable(),
  harvestDate: z.string().nullable(),
  packageCount: z.number().int().nullable(),
  packageType: z.string().nullable(),
  collectorNames: z.array(z.string()),
  notes: z.string().nullable(),
  declaredBy: z.uuid(),
  submittedAt: z.string().nullable(),
  rowVersion: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const LotCounts = z.object({
  lineage: z.number().int(),
  custody: z.number().int(),
  lab: z.number().int(),
  qa: z.number().int(),
  evidence: z.number().int(),
  history: z.number().int(),
});
export const LotDetailDTO = LotDTO.extend({ counts: LotCounts });

const csv = <T extends z.ZodType>(item: T) =>
  z.preprocess(
    (v) => (typeof v === 'string' ? v.split(',').filter(Boolean) : v),
    z.array(item).max(10),
  );

export const LotListInput = z.object({
  status: csv(z.enum(LotStatus)).optional(),
  materialId: z.uuid().optional(),
  siteId: z.uuid().optional(),
  alert: z.enum(['UNDER_INVESTIGATION', 'RECALLED']).optional(),
  q: z.string().trim().max(80).optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
export const LotListOutput = z.object({
  items: z.array(LotDTO),
  nextCursor: z.string().nullable(),
});

export const LotGetInput = z
  .object({ code: z.string().trim().max(40).optional(), lotId: z.uuid().optional() })
  .refine((v) => (v.code === undefined) !== (v.lotId === undefined), {
    error: 'Give a code or a lotId.',
  });

export const LotHistoryInput = z.object({
  lotId: z.uuid(),
  cursor: z.string().max(40).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export const LotHistoryOutput = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      command: z.string(),
      entityType: z.string(),
      at: z.string(),
      via: z.enum(Via),
      org: OrgRef.nullable(),
      /** before/after are shown only for the viewer's own org's events (R12). */
      own: z.boolean(),
      before: z.unknown().optional(),
      after: z.unknown().optional(),
    }),
  ),
  nextCursor: z.string().nullable(),
});

export type LotDTO = z.infer<typeof LotDTO>;
