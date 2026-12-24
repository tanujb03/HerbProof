// Lineage trace, recall impact, investigations, recall (SDD §12.5, §13.5, R15; P46).
import { z } from 'zod';

import { Form, LotStatus, PlantPart } from '../enums.js';

import { LotAlert } from './lots.js';

const code = z.string().trim().min(1).max(40);

export const LineageTraceInput = z.object({
  code,
  direction: z.enum(['UP', 'DOWN', 'BOTH']).default('BOTH'),
  depth: z.coerce.number().int().min(1).max(10).default(3),
  /**
   * IMPACT also brings in the recall impact set (screen 21): the focus's sister lots — other
   * products of its ancestors — with their edges, so the recall path can reach them.
   */
  scope: z.enum(['LINEAGE', 'IMPACT']).default('LINEAGE'),
});

/** A node for React Flow. Another org's lot shows identity and alert only (SDD §4.4). */
export const LineageNodeDTO = z.object({
  lotId: z.uuid(),
  code: z.string().nullable(),
  botanicalName: z.string(),
  /** The material's first common name (screen 21: node line 2). */
  commonName: z.string().nullable(),
  plantPart: z.enum(PlantPart),
  form: z.enum(Form),
  holderName: z.string(),
  own: z.boolean(),
  /** Own lots only. */
  status: z.enum(LotStatus).nullable(),
  qtyKg: z.string().nullable(),
  alert: LotAlert,
  /** 0 = the focus; negative = upstream levels, positive = downstream levels. */
  level: z.number().int(),
  /** How the lot relates to the focus (SISTER: another product of one of its ancestors). */
  relation: z.enum(['FOCUS', 'UP', 'DOWN', 'SISTER']),
  /** Upstream: % of the focus that came from this lot; downstream: % of this lot that came from the focus. */
  contributionShare: z.string(),
});
export const LineageEdgeDTO = z.object({
  parentLotId: z.uuid(),
  childLotId: z.uuid(),
  /** Shown when either end is the viewer's own lot. */
  qtyKg: z.string().nullable(),
});
export const LineageTraceDTO = z.object({
  focusLotId: z.uuid(),
  nodes: z.array(LineageNodeDTO),
  edges: z.array(LineageEdgeDTO),
  truncated: z.boolean(),
});
export type LineageTraceDTO = z.infer<typeof LineageTraceDTO>;

export const RecallImpactInput = z.object({ code });
export const RecallImpactDTO = z.object({
  rootLotId: z.uuid(),
  rows: z.array(
    z.object({
      lotId: z.uuid(),
      code: z.string().nullable(),
      holderName: z.string(),
      own: z.boolean(),
      status: z.enum(LotStatus).nullable(),
      qtyKg: z.string().nullable(),
      alert: LotAlert,
      /** % of this lot that came from the root's source lots (its furthest ancestors), 1 decimal. */
      contributionShare: z.string(),
    }),
  ),
  counts: z.object({ lots: z.number().int(), orgs: z.number().int() }),
});
export type RecallImpactDTO = z.infer<typeof RecallImpactDTO>;

const reason = z.string().trim().min(10).max(1000);
export const InvestigationRaiseInput = z.object({ rootLotId: z.uuid(), reason });
export const InvestigationRaiseDTO = z.object({
  rootLotId: z.uuid(),
  rootCode: z.string().nullable(),
  flagIds: z.array(z.uuid()),
  flaggedLotIds: z.array(z.uuid()),
  /** Not flagged: recalled lots, lots this org already flagged, and this org's own lots. */
  skipped: z.object({
    recalled: z.number().int(),
    alreadyOpen: z.number().int(),
    own: z.number().int(),
  }),
  orgsNotified: z.number().int(),
});
export type InvestigationRaiseDTO = z.infer<typeof InvestigationRaiseDTO>;
export const InvestigationClearInput = z.union([
  z.object({ flagId: z.uuid(), reason }).strict(),
  /** The raising org closes every OPEN flag it raised for this root. */
  z.object({ rootLotId: z.uuid(), reason }).strict(),
]);
export const InvestigationClearDTO = z.object({
  clearedFlagIds: z.array(z.uuid()),
  lotIds: z.array(z.uuid()),
});
export type InvestigationClearDTO = z.infer<typeof InvestigationClearDTO>;

export const LotRecallInput = z.object({ lotId: z.uuid(), reason });
