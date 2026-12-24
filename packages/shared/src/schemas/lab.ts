// Lab: samples, test orders (SDD §9.2 sample, test_order; §10 TestOrder; §4.4 lab visibility).
import { z } from 'zod';

import { DECIMAL_RE, normalizeDecimal } from '../decimal.js';
import { Form, PlantPart, ResultSetStatus, SampleStatus, TestOrderStatus } from '../enums.js';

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
    /** The material's first common name (shown first; the botanical name follows in italics). */
    commonName: z.string().nullable(),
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
  /** The newest test order on this sample (owning org only; null for a lab or when none). */
  testOrder: z
    .object({
      id: z.uuid(),
      code: z.string(),
      status: z.enum(TestOrderStatus),
      labName: z.string(),
      latestResultSetStatus: z.enum(ResultSetStatus).nullable(),
    })
    .nullable(),
  /** Derived lifecycle stage for the samples screen (see `sampleStage`). */
  stage: z.enum(['NOT_SENT', 'AT_LAB', 'RETURNED', 'SIGNED', 'CLOSED']),
});
export type SampleDTO = z.infer<typeof SampleDTO>;
export const SampleListOutput = z.object({
  items: z.array(SampleDTO),
  nextCursor: z.string().nullable(),
});

export const SampleStage = z.enum(['NOT_SENT', 'AT_LAB', 'RETURNED', 'SIGNED', 'CLOSED']);
export type SampleStage = z.infer<typeof SampleStage>;

/**
 * Where a sample is in its life, from its own status and its newest test order (screen 15):
 * NOT_SENT until it is sent, AT_LAB while the lab works, RETURNED when the newest result set was
 * returned to the technician, SIGNED once signed, CLOSED when rejected, cancelled or consumed.
 */
export function sampleStage(
  status: SampleStatus,
  order: { status: TestOrderStatus; latestResultSetStatus: ResultSetStatus | null } | null,
): SampleStage {
  if (order?.status === 'SIGNED') return 'SIGNED';
  if (status === 'REJECTED' || order?.status === 'REJECTED' || order?.status === 'CANCELLED')
    return 'CLOSED';
  if (order?.latestResultSetStatus === 'RETURNED') return 'RETURNED';
  if (status === 'CREATED') return 'NOT_SENT';
  if (status === 'CONSUMED' && !order) return 'CLOSED';
  return 'AT_LAB';
}

export const SampleSummaryOutput = z.object({
  notSent: z.number().int(),
  atLab: z.number().int(),
  returned: z.number().int(),
  signed: z.number().int(),
  /** Grams sampled since the 1st of this month (Asia/Kolkata). */
  monthG: z.string(),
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
  /** When it was requested (from the uuidv7 id). */
  requestedAt: z.string(),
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
export const TestOrderSummaryInput = z.object({ side: z.enum(['LAB', 'REQUESTER']) });
export const TestOrderSummaryOutput = z.object({
  /** Counts per `testOrder.list` tab, plus `all`. */
  tabs: z.object({
    all: z.number().int(),
    new: z.number().int(),
    in_progress: z.number().int(),
    returned: z.number().int(),
    submitted: z.number().int(),
    signed: z.number().int(),
    closed: z.number().int(),
  }),
  /** Orders signed in the last 7 days. */
  signedThisWeek: z.number().int(),
  /** Median hours from request to signature over the last 50 signed orders; null when none. */
  medianTurnaroundH: z.number().nullable(),
});
export type TestOrderSummaryOutput = z.infer<typeof TestOrderSummaryOutput>;

export const TestOrderGetInput = z
  .object({ testOrderId: z.uuid().optional(), code: z.string().trim().max(40).optional() })
  .refine((v) => (v.testOrderId === undefined) !== (v.code === undefined), {
    error: 'Give a testOrderId or a code.',
  });

// ── Result sets (P41; SDD §9.2 result_set/result, §10 ResultSet, §13.4) ──
const Decimal = z
  .string()
  .trim()
  .refine((v) => DECIMAL_RE.test(v), { error: 'Use a plain decimal like 10 or 0.5.' })
  .transform(normalizeDecimal);

export const ResultInput = z
  .object({
    parameterId: z.uuid(),
    valueNum: Decimal.optional(),
    valueText: z.string().trim().min(1).max(200).optional(),
    unit: z.string().trim().min(1).max(40),
    method: z.string().trim().min(1).max(120),
    lod: Decimal.optional(),
    loq: Decimal.optional(),
    notTested: z.boolean().default(false),
    remark: z.string().trim().max(500).optional(),
  })
  .superRefine((r, ctx) => {
    if (r.notTested) {
      if (r.valueNum !== undefined || r.valueText !== undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['notTested'],
          message: 'A parameter not tested has no value.',
        });
      }
      if (!r.remark)
        ctx.addIssue({ code: 'custom', path: ['remark'], message: 'Say why it was not tested.' });
    } else if (r.valueNum === undefined && r.valueText === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['valueNum'],
        message: 'Enter a value or mark it not tested.',
      });
    }
  });

export const ResultSetSaveDraftInput = z
  .object({
    testOrderId: z.uuid(),
    /** The row_version the editor loaded; required once the set exists (SDD §9.1). */
    expectedRowVersion: z.number().int().positive().optional(),
    /** Replaces the whole list of results of the open version. */
    results: z.array(ResultInput).max(60),
  })
  .superRefine((v, ctx) => {
    const seen = new Set<string>();
    v.results.forEach((r, i) => {
      if (seen.has(r.parameterId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['results', i, 'parameterId'],
          message: 'Each parameter once.',
        });
      }
      seen.add(r.parameterId);
    });
  });
export const ResultSetSubmitInput = z.object({
  resultSetId: z.uuid(),
  expectedRowVersion: z.number().int().positive(),
  coaEvidenceId: z.uuid(),
});
export const ResultSetReturnInput = z.object({ resultSetId: z.uuid(), reason: reason(10) });
export const ResultSetSignInput = z.object({
  resultSetId: z.uuid(),
  expectedRowVersion: z.number().int().positive(),
});
export const ResultSetStartAmendmentInput = z.object({ testOrderId: z.uuid(), reason: reason(10) });
export const ResultSetGetInput = z.object({
  testOrderId: z.uuid(),
  /** Omit for the newest version the viewer may see. */
  version: z.coerce.number().int().positive().optional(),
});

export const ResultDTO = z.object({
  parameterId: z.uuid(),
  code: z.string(),
  name: z.string(),
  valueNum: z.string().nullable(),
  valueText: z.string().nullable(),
  unit: z.string(),
  method: z.string(),
  lod: z.string().nullable(),
  loq: z.string().nullable(),
  notTested: z.boolean(),
  remark: z.string().nullable(),
});

export const ResultSetDTO = z.object({
  id: z.uuid(),
  testOrderId: z.uuid(),
  testOrderCode: z.string(),
  version: z.number().int(),
  status: z.enum(ResultSetStatus),
  submittedAt: z.string().nullable(),
  signedAt: z.string().nullable(),
  /** The signatory's name, as on a certificate of analysis. */
  signedByName: z.string().nullable(),
  amendsResultSetId: z.uuid().nullable(),
  amendmentReason: z.string().nullable(),
  coaEvidenceId: z.uuid().nullable(),
  rowVersion: z.number().int(),
  /** Lab-internal (null for the requesting org): who entered/submitted, why it was returned. */
  lab: z
    .object({
      enteredBy: z.uuid(),
      submittedBy: z.uuid().nullable(),
      returnReason: z.string().nullable(),
    })
    .nullable(),
  results: z.array(ResultDTO),
});
export type ResultSetDTO = z.infer<typeof ResultSetDTO>;

// ── Evaluation (P42; SDD §12.6, R9) ──
export const Verdict = z.enum([
  'CONFORMING',
  'NON_CONFORMING',
  'MISSING',
  'NOT_TESTED',
  'INCONCLUSIVE',
  'REPORTED',
]);
export const Overall = z.enum(['PASS', 'FAIL', 'INCOMPLETE']);

export const EvaluationDTO = z.object({
  overall: Overall,
  specVersionId: z.uuid(),
  specVersion: z.number().int(),
  /** The result set evaluated, or null for an unsaved draft preview. */
  resultSetId: z.uuid().nullable(),
  resultSetVersion: z.number().int().nullable(),
  source: z.enum(['SIGNED', 'RESULT_SET', 'DRAFT_PREVIEW']),
  rows: z.array(
    z.object({
      code: z.string(),
      name: z.string(),
      verdict: Verdict,
      value: z.string().nullable(),
      unit: z.string().nullable(),
      limit: z.string().nullable(),
      rule: z.string(),
      note: z.string().nullable(),
    }),
  ),
});
export type EvaluationDTO = z.infer<typeof EvaluationDTO>;

export const ResultSetEvaluateInput = z.union([
  z.object({ resultSetId: z.uuid() }).strict(),
  z.object({ testOrderId: z.uuid() }).strict(),
  /** Lab only: evaluate results being entered, without saving them. */
  z.object({ testOrderId: z.uuid(), draft: z.array(ResultInput).max(60) }).strict(),
]);
