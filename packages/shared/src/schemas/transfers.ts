// Transfers: dispatch / cancel / receive (SDD §9.2 transfer, §10 Transfer, §13.2).
import { z } from 'zod';

import { Form, PlantPart, TransferStatus } from '../enums.js';
import { kgToGrams } from '../units.js';

/** kg (≤ 3 decimals) → grams, allowing zero (e.g. nothing damaged). */
const KgAllowZero = z.union([z.string().trim(), z.number()]).transform((v, ctx) => {
  try {
    return kgToGrams(v);
  } catch (e) {
    ctx.addIssue({ code: 'custom', message: e instanceof Error ? e.message : 'Invalid quantity.' });
    return z.NEVER;
  }
});

export const TransferDispatchInput = z.object({
  lotId: z.uuid(),
  toOrgId: z.uuid(),
  carrierRef: z.string().trim().max(120).optional(),
  conditionNote: z.string().trim().max(1000).optional(),
});
export const TransferRef = z.object({ transferId: z.uuid() });
export const TransferReceiveInput = z.object({
  transferId: z.uuid(),
  receivedKg: KgAllowZero,
  damagedKg: KgAllowZero.default(0n),
  conditionNote: z.string().trim().max(1000).optional(),
  /** Photos/documents already uploaded against this transfer (evidence linkedType TRANSFER). */
  evidenceIds: z.array(z.uuid()).max(10).default([]),
});

const OrgRef = z.object({ id: z.uuid(), name: z.string() });
const optionalQty = { g: z.string().nullable(), kg: z.string().nullable() };

export const TransferDTO = z.object({
  id: z.uuid(),
  code: z.string(),
  status: z.enum(TransferStatus),
  /** From the viewer's side. */
  direction: z.enum(['OUTGOING', 'INCOMING']),
  lot: z.object({
    id: z.uuid(),
    code: z.string().nullable(),
    botanicalName: z.string(),
    plantPart: z.enum(PlantPart),
    form: z.enum(Form),
  }),
  fromOrg: OrgRef,
  toOrg: OrgRef,
  dispatchedG: z.string(),
  dispatchedKg: z.string(),
  received: z.object(optionalQty),
  damaged: z.object(optionalQty),
  shortage: z.object(optionalQty),
  carrierRef: z.string().nullable(),
  conditionNote: z.string().nullable(),
  dispatchedAt: z.string(),
  receivedAt: z.string().nullable(),
});
export type TransferDTO = z.infer<typeof TransferDTO>;

export const TransferListInput = z.object({
  dir: z.enum(['incoming', 'outgoing']),
  status: z.enum(TransferStatus).optional(),
  cursor: z.string().max(40).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
export const TransferListOutput = z.object({
  items: z.array(TransferDTO),
  nextCursor: z.string().nullable(),
});
export const TransferGetInput = z
  .object({ transferId: z.uuid().optional(), code: z.string().trim().max(40).optional() })
  .refine((v) => (v.transferId === undefined) !== (v.code === undefined), {
    error: 'Give a transferId or a code.',
  });

export const TransferSummaryOutput = z.object({
  /** Transfers on their way to the active org (DISPATCHED). */
  incomingOpen: z.number().int(),
  /** Transfers the active org dispatched that are not received or cancelled yet. */
  outgoingOpen: z.number().int(),
  incomingAll: z.number().int(),
  outgoingAll: z.number().int(),
});
