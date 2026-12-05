// Lab: samples, test orders (SDD §9.2 sample, test_order; §10 TestOrder; §4.4 lab visibility).
import { z } from 'zod';

import { Form, PlantPart, SampleStatus, TestOrderStatus } from '../enums.js';

import { DEMO_LABEL, SpecParameterDTO } from './catalog.js';
import { QtyKg } from './lots.js';

const reason = (min: number) => z.string().trim().min(min).max(1000);

// ── Samples ──
export const SampleCreateInput = z.object({
  lotId: z.uuid(),
  qtyKg: QtyKg,
  sealId: z.string().trim().max(60).optional(),
});
export const SampleSendInput = z.object({ sampleId: z.uuid(), testOrderId: z.uuid() });
export const SampleListInput = z.object({
  lotId: z.uuid().optional(),
  status: z.enum(SampleStatus).optional(),
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

/** What a lab may know about the sampled lot (SDD §4.4): code, material and form only. */
export const SampledLotDTO = z
  .object({
    id: z.uuid(),
    code: z.string().nullable(),
    botanicalName: z.string(),
    plantPart: z.enum(PlantPart),
    form: z.enum(Form),
  })
  .strict();

export const SampleDTO = z.object({
  id: z.uuid(),
  code: z.string(),
  status: z.enum(SampleStatus),
  qtyG: z.string(),
  qtyKg: z.string(),
  sealId: z.string().nullable(),
  takenAt: z.string(),
  lot: SampledLotDTO,
  /** The SAMPLE operation (owning org only; null for a lab). */
  operationId: z.uuid().nullable(),
  operationCode: z.string().nullable(),
});
export type SampleDTO = z.infer<typeof SampleDTO>;
export const SampleListOutput = z.object({
  items: z.array(SampleDTO),
  nextCursor: z.string().nullable(),
});

// ── Test orders ──
export const TestOrderRequestInput = z.object({
  sampleId: z.uuid(),
  labOrgId: z.uuid(),
  specVersionId: z.uuid(),
});
export const TestOrderRetestInput = z.object({ parentId: z.uuid(), reason: reason(10) });
export const TestOrderRef = z.object({ testOrderId: z.uuid() });
export const TestOrderRejectInput = z.object({ testOrderId: z.uuid(), reason: reason(10) });

export const TestOrderTab = z.enum([
  'new',
  'in_progress',
  'returned',
  'submitted',
  'signed',
  'closed',
]);
export const TestOrderListInput = z.object({
  /** LAB: orders addressed to the active org; REQUESTER: orders it placed. */
  side: z.enum(['LAB', 'REQUESTER']),
  tab: TestOrderTab.optional(),
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

/** The spec version pinned on an order, as the lab sees it (no approver or org internals). */
export const PinnedSpecDTO = z.object({
  id: z.uuid(),
  version: z.number().int(),
  specName: z.string(),
  isDemo: z.boolean(),
  demoLabel: z.literal(DEMO_LABEL).nullable(),
  parameters: z.array(SpecParameterDTO),
});

const OrgRef = z.object({ id: z.uuid(), name: z.string() });

export const TestOrderDTO = z.object({
  id: z.uuid(),
  code: z.string(),
  status: z.enum(TestOrderStatus),
  /** From the viewer's side. */
  side: z.enum(['LAB', 'REQUESTER']),
  requestingOrg: OrgRef,
  labOrg: OrgRef,
  sample: z.object({
    id: z.uuid(),
    code: z.string(),
    qtyKg: z.string(),
    sealId: z.string().nullable(),
    status: z.enum(SampleStatus),
  }),
  lot: SampledLotDTO,
  spec: PinnedSpecDTO,
  rejectReason: z.string().nullable(),
  parentTestOrderId: z.uuid().nullable(),
  retestReason: z.string().nullable(),
  /** Status of the newest result set, if any (drives the "returned" tab). */
  latestResultSet: z
    .object({ id: z.uuid(), version: z.number().int(), status: z.string() })
    .nullable(),
});
export type TestOrderDTO = z.infer<typeof TestOrderDTO>;
export const TestOrderListOutput = z.object({
  items: z.array(TestOrderDTO),
  nextCursor: z.string().nullable(),
});
export const TestOrderGetInput = z
  .object({ testOrderId: z.uuid().optional(), code: z.string().trim().max(40).optional() })
  .refine((v) => (v.testOrderId === undefined) !== (v.code === undefined), {
    error: 'Give a testOrderId or a code.',
  });
