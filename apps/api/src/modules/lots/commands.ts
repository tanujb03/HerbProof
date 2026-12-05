// Lot commands (SDD §10 Lot.status, §12.4): draft → submit → amend. Quantities are integer grams.
import { v7 as uuidv7 } from 'uuid';
import { z } from 'zod';

import {
  LotAmendInput,
  LotCreateDraftInput,
  LotDTO,
  LotRef,
  LotSubmitInput,
  LotUpdateDraftInput,
  gramsToKgString,
} from '@herbproof/shared';

import { roles } from '../../core/authz/roles.js';
import { nextCode } from '../../core/codes/codeGenerator.js';
import { defineCommand } from '../../core/command/defineCommand.js';
import { AppError } from '../../core/errors/AppError.js';

import { fromDate, lotInclude, toDate, toLotDTO } from './dto.js';

import type { Tx } from '../../db/tx.js';

const LOTS = roles('lots'); // COLLECTOR, PROCESSOR, QA_MANAGER

const notUsable = (message: string) => new AppError('E_LOT_NOT_USABLE', { message });
const stale = () =>
  new AppError('E_CONFLICT_VERSION', {
    message: 'This lot was changed meanwhile. Reload it and try again.',
  });

async function assertMaterial(tx: Tx, materialId: string): Promise<void> {
  const m = await tx.material.findUnique({ where: { id: materialId }, select: { id: true } });
  if (!m)
    throw new AppError('E_NOT_FOUND', { message: 'Material not found.', field: 'materialId' });
}

async function assertOwnSite(tx: Tx, orgId: string, siteId: string): Promise<void> {
  const s = await tx.site.findUnique({ where: { id: siteId }, select: { orgId: true } });
  if (s?.orgId !== orgId)
    throw new AppError('E_NOT_FOUND', { message: 'Site not found.', field: 'siteId' });
}

/** A DRAFT of the active org. Submitted lots are never edited in place (R3). */
async function loadOwnDraft(tx: Tx, orgId: string, lotId: string) {
  const lot = await tx.lot.findUnique({ where: { id: lotId }, include: lotInclude });
  if (lot?.originOrgId !== orgId) throw new AppError('E_NOT_FOUND', { message: 'Lot not found.' });
  if (lot.status !== 'DRAFT') {
    throw notUsable(
      'Only DRAFT lots can be edited. A submitted lot changes through operations or amendments.',
    );
  }
  return lot;
}

export const lotCreateDraft = defineCommand({
  name: 'lot.createDraft',
  tier: 'DRAFT',
  roles: LOTS,
  input: LotCreateDraftInput,
  output: LotDTO,
  describe: {
    en: 'Start a new source lot as a draft (material, quantity, site, harvest date)',
    hi: 'नया स्रोत लॉट ड्राफ़्ट के रूप में शुरू करें (सामग्री, मात्रा, स्थल, कटाई की तारीख)',
    mr: 'नवा स्रोत लॉट मसुदा म्हणून सुरू करा (साहित्य, प्रमाण, ठिकाण, कापणीची तारीख)',
  },
  criticalFields: ['qtyKg', 'materialId', 'siteId', 'harvestDate'],
  handler: async (ctx, input, tx) => {
    await assertMaterial(tx, input.materialId);
    if (input.siteId) await assertOwnSite(tx, ctx.orgId, input.siteId);
    const lot = await tx.lot.create({
      data: {
        id: uuidv7(),
        holderOrgId: ctx.orgId,
        originOrgId: ctx.orgId,
        materialId: input.materialId,
        form: input.form,
        qtyG: input.qtyKg,
        initialQtyG: input.qtyKg,
        status: 'DRAFT',
        originType: 'SOURCE',
        siteId: input.siteId ?? null,
        harvestDate: input.harvestDate ? toDate(input.harvestDate) : null,
        declaredBy: ctx.user.id,
        packageCount: input.packageCount ?? null,
        packageType: input.packageType ?? null,
        collectorNames: input.collectorNames,
        notes: input.notes ?? null,
      },
      include: lotInclude,
    });
    return toLotDTO(lot, ctx.orgId);
  },
  audit: (_input, out) => [{ entityType: 'LOT', entityId: out.id, after: out }],
  copilot: { expose: true },
});

export const lotUpdateDraft = defineCommand({
  name: 'lot.updateDraft',
  tier: 'DRAFT',
  roles: LOTS,
  input: LotUpdateDraftInput,
  output: LotDTO.extend({ before: LotDTO }),
  describe: {
    en: 'Edit a draft lot',
    hi: 'ड्राफ़्ट लॉट संपादित करें',
    mr: 'मसुदा लॉट संपादित करा',
  },
  handler: async (ctx, input, tx) => {
    const before = await loadOwnDraft(tx, ctx.orgId, input.lotId);
    if (input.materialId) await assertMaterial(tx, input.materialId);
    if (input.siteId) await assertOwnSite(tx, ctx.orgId, input.siteId);

    // Optimistic concurrency (SDD §9.1) and still-DRAFT, in one conditional update.
    const res = await tx.lot.updateMany({
      where: { id: before.id, status: 'DRAFT', rowVersion: input.expectedRowVersion },
      data: {
        rowVersion: { increment: 1 },
        ...(input.materialId !== undefined && { materialId: input.materialId }),
        ...(input.form !== undefined && { form: input.form }),
        ...(input.qtyKg !== undefined && { qtyG: input.qtyKg, initialQtyG: input.qtyKg }),
        ...(input.packageCount !== undefined && { packageCount: input.packageCount }),
        ...(input.packageType !== undefined && { packageType: input.packageType }),
        ...(input.siteId !== undefined && { siteId: input.siteId }),
        ...(input.harvestDate !== undefined && {
          harvestDate: input.harvestDate ? toDate(input.harvestDate) : null,
        }),
        ...(input.collectorNames !== undefined && { collectorNames: input.collectorNames }),
        ...(input.notes !== undefined && { notes: input.notes }),
      },
    });
    if (res.count === 0) throw stale();
    const after = await tx.lot.findUniqueOrThrow({ where: { id: before.id }, include: lotInclude });
    return { ...toLotDTO(after, ctx.orgId), before: toLotDTO(before, ctx.orgId) };
  },
  audit: (_input, out) => {
    const { before, ...after } = out;
    return [{ entityType: 'LOT', entityId: out.id, before, after }];
  },
  copilot: { expose: true },
});

export const lotDiscardDraft = defineCommand({
  name: 'lot.discardDraft',
  tier: 'DRAFT',
  roles: LOTS,
  input: LotRef,
  output: z.object({ discarded: LotDTO }),
  describe: {
    en: 'Discard (delete) a draft lot',
    hi: 'ड्राफ़्ट लॉट हटाएँ',
    mr: 'मसुदा लॉट काढून टाका',
  },
  criticalFields: ['lotId'],
  handler: async (ctx, input, tx) => {
    const lot = await loadOwnDraft(tx, ctx.orgId, input.lotId);
    const gone = await tx.lot.deleteMany({ where: { id: lot.id, status: 'DRAFT' } });
    if (gone.count === 0) throw stale();
    return { discarded: toLotDTO(lot, ctx.orgId) };
  },
  // The row is gone; the audit trail keeps what was discarded.
  audit: (_input, out) => [
    { entityType: 'LOT', entityId: out.discarded.id, before: out.discarded },
  ],
  copilot: { expose: true },
});

export const lotSubmit = defineCommand({
  name: 'lot.submit',
  tier: 'WRITE',
  roles: LOTS,
  input: LotSubmitInput,
  output: LotDTO.extend({ operationId: z.uuid(), operationCode: z.string() }),
  describe: {
    en: 'Submit a draft lot: it gets its LOT code and becomes ACTIVE',
    hi: 'ड्राफ़्ट लॉट जमा करें: उसे LOT कोड मिलता है और वह ACTIVE हो जाता है',
    mr: 'मसुदा लॉट सादर करा: त्याला LOT कोड मिळतो आणि तो ACTIVE होतो',
  },
  criticalFields: ['qtyKg', 'materialId', 'siteId', 'harvestDate'],
  handler: async (ctx, input, tx) => {
    const draft = await loadOwnDraft(tx, ctx.orgId, input.lotId);
    // What was confirmed must be exactly what is stored.
    const confirmed =
      draft.rowVersion === input.expectedRowVersion &&
      draft.qtyG === input.qtyKg &&
      draft.materialId === input.materialId &&
      draft.siteId === input.siteId &&
      fromDate(draft.harvestDate) === input.harvestDate;
    if (!confirmed) {
      throw new AppError('E_CONFLICT_VERSION', {
        message: `The draft differs from what was confirmed (stored: ${gramsToKgString(draft.qtyG)} kg). Reload and confirm again.`,
      });
    }
    await assertOwnSite(tx, ctx.orgId, input.siteId);

    const code = await nextCode(tx, 'LOT');
    const done = await tx.lot.updateMany({
      where: { id: draft.id, status: 'DRAFT', rowVersion: input.expectedRowVersion },
      data: {
        code,
        status: 'ACTIVE',
        submittedAt: new Date(),
        initialQtyG: draft.qtyG,
        rowVersion: { increment: 1 },
      },
    });
    if (done.count === 0) throw stale();

    // Lineage root: a CREATE operation whose single output is the lot itself.
    const operation = await tx.operation.create({
      data: {
        id: uuidv7(),
        code: await nextCode(tx, 'OP'),
        type: 'CREATE',
        orgId: ctx.orgId,
        performedBy: ctx.user.id,
        outputs: { create: [{ lotId: draft.id, qtyG: draft.qtyG }] },
      },
    });
    const lot = await tx.lot.findUniqueOrThrow({ where: { id: draft.id }, include: lotInclude });
    return {
      ...toLotDTO(lot, ctx.orgId),
      operationId: operation.id,
      operationCode: operation.code,
    };
  },
  audit: (_input, out) => {
    const { operationId, operationCode, ...lot } = out;
    return [
      { entityType: 'LOT', entityId: lot.id, after: lot },
      {
        entityType: 'OPERATION',
        entityId: operationId,
        after: {
          code: operationCode,
          type: 'CREATE',
          outputs: [{ lotId: lot.id, qtyG: lot.qtyG }],
        },
      },
    ];
  },
  copilot: { expose: true },
});

const AMENDABLE = ['harvestDate', 'siteId', 'collectorNames', 'notes'] as const;

export const lotAmend = defineCommand({
  name: 'lot.amend',
  tier: 'WRITE',
  roles: LOTS,
  input: LotAmendInput,
  output: LotDTO.extend({
    amendments: z.array(
      z.object({ id: z.uuid(), field: z.string(), oldValue: z.unknown(), newValue: z.unknown() }),
    ),
  }),
  describe: {
    en: 'Correct a submitted lot’s declaration (harvest date, site, collectors, notes) with a reason',
    hi: 'जमा किए गए लॉट की घोषणा (कटाई तारीख, स्थल, संग्राहक, नोट्स) कारण सहित सुधारें',
    mr: 'सादर केलेल्या लॉटची घोषणा (कापणी तारीख, ठिकाण, संग्राहक, नोंदी) कारणासह दुरुस्त करा',
  },
  criticalFields: ['lotId', 'reason'],
  handler: async (ctx, input, tx) => {
    const before = await tx.lot.findUnique({ where: { id: input.lotId }, include: lotInclude });
    // Only the declaring (origin) org corrects its own declaration.
    if (before?.originOrgId !== ctx.orgId)
      throw new AppError('E_NOT_FOUND', { message: 'Lot not found.' });
    if (before.status === 'DRAFT') throw notUsable('A draft is edited, not amended.');
    if (input.siteId) await assertOwnSite(tx, ctx.orgId, input.siteId);

    const current: Record<(typeof AMENDABLE)[number], unknown> = {
      harvestDate: fromDate(before.harvestDate),
      siteId: before.siteId,
      collectorNames: before.collectorNames,
      notes: before.notes,
    };
    const changes = AMENDABLE.filter(
      (f) =>
        f in input &&
        JSON.stringify((input as Record<string, unknown>)[f]) !== JSON.stringify(current[f]),
    );
    if (changes.length === 0) throw new AppError('E_VALIDATION', { message: 'Nothing changes.' });

    const amendments = [];
    for (const field of changes) {
      const newValue = (input as Record<string, unknown>)[field];
      const row = await tx.lotAmendment.create({
        data: {
          id: uuidv7(),
          lotId: before.id,
          field,
          oldValue: current[field] as never,
          newValue: newValue as never,
          reason: input.reason,
          amendedBy: ctx.user.id,
        },
      });
      amendments.push({ id: row.id, field, oldValue: current[field], newValue });
    }

    await tx.lot.update({
      where: { id: before.id },
      data: {
        rowVersion: { increment: 1 },
        ...(input.harvestDate !== undefined && { harvestDate: toDate(input.harvestDate) }),
        ...(input.siteId !== undefined && { siteId: input.siteId }),
        ...(input.collectorNames !== undefined && { collectorNames: input.collectorNames }),
        ...(input.notes !== undefined && { notes: input.notes }),
      },
    });
    const after = await tx.lot.findUniqueOrThrow({ where: { id: before.id }, include: lotInclude });
    return { ...toLotDTO(after, ctx.orgId), amendments };
  },
  audit: (input, out) => {
    const { amendments, ...lot } = out;
    return [
      { entityType: 'LOT', entityId: lot.id, after: lot },
      ...amendments.map((a) => ({
        entityType: 'LOT_AMENDMENT',
        entityId: a.id,
        after: {
          lotId: lot.id,
          field: a.field,
          oldValue: a.oldValue,
          newValue: a.newValue,
          reason: input.reason,
        },
      })),
    ];
  },
  copilot: { expose: true },
});
