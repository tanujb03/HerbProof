// Operations: merge / split / process (SDD §12.4, §13.1, R1, R2, R6).
import { z } from 'zod';

import { Form, LossCategory, OperationType, ProcessStep } from '../enums.js';

import { QtyKg } from './lots.js';

const lotId = z.uuid();
const note = z.string().trim().max(500).optional();

export const OperationMergeInput = z.object({
  lotIds: z.array(lotId).min(2).max(20),
  notes: z.string().trim().max(2000).optional(),
});

export const OperationSplitInput = z.object({
  lotId,
  outputsKg: z.array(QtyKg).min(1).max(20),
  notes: z.string().trim().max(2000).optional(),
});

export const OperationProcessInput = z.object({
  inputs: z
    .array(z.object({ lotId, qtyKg: QtyKg }))
    .min(1)
    .max(20),
  steps: z.array(z.enum(ProcessStep)).min(1).max(8),
  outputForm: z.enum(Form),
  outputKg: QtyKg,
  losses: z
    .array(z.object({ category: z.enum(LossCategory), qtyKg: QtyKg, note }))
    .max(10)
    .default([]),
  notes: z.string().trim().max(2000).optional(),
});

const Qty = { qtyG: z.string(), qtyKg: z.string() };

export const OperationResultDTO = z.object({
  operation: z.object({
    id: z.uuid(),
    code: z.string(),
    type: z.enum(OperationType),
    performedAt: z.string(),
    processSteps: z.array(z.enum(ProcessStep)),
    losses: z.array(
      z.object({ category: z.enum(LossCategory), ...Qty, note: z.string().nullable() }),
    ),
  }),
  inputs: z.array(
    z.object({
      lotId: z.uuid(),
      code: z.string().nullable(),
      consumedG: z.string(),
      consumedKg: z.string(),
      remainingG: z.string(),
      remainingKg: z.string(),
      depleted: z.boolean(),
    }),
  ),
  outputs: z.array(z.object({ lotId: z.uuid(), code: z.string(), form: z.enum(Form), ...Qty })),
  balance: z.object({
    inG: z.string(),
    outG: z.string(),
    lossG: z.string(),
    sampleG: z.string(),
    diffG: z.string(),
  }),
});
export type OperationResultDTO = z.infer<typeof OperationResultDTO>;
