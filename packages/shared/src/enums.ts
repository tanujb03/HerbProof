// Domain enums mirrored from apps/api/prisma/schema.prisma (SDD §9).
// Client-safe: no Prisma import. apps/api/test/enums.test.ts fails if these drift from the schema.

export const OrgKind = {
  COLLECTOR: 'COLLECTOR',
  PROCESSOR: 'PROCESSOR',
  LAB: 'LAB',
  MANUFACTURER: 'MANUFACTURER',
} as const;
export type OrgKind = (typeof OrgKind)[keyof typeof OrgKind];

export const Role = {
  ORG_ADMIN: 'ORG_ADMIN',
  COLLECTOR: 'COLLECTOR',
  PROCESSOR: 'PROCESSOR',
  LAB_TECH: 'LAB_TECH',
  LAB_SIGNATORY: 'LAB_SIGNATORY',
  QA_MANAGER: 'QA_MANAGER',
} as const;
export type Role = (typeof Role)[keyof typeof Role];

/** The working roles each org kind needs (SDD §4.1–§4.2). ORG_ADMIN is valid for every kind. */
export const KIND_ROLES: Record<OrgKind, Role[]> = {
  COLLECTOR: ['COLLECTOR'],
  PROCESSOR: ['PROCESSOR'],
  LAB: ['LAB_TECH', 'LAB_SIGNATORY'],
  MANUFACTURER: ['QA_MANAGER'],
};

/** Roles that make sense in an org of these kinds: ORG_ADMIN + each kind's working roles. */
export function rolesForKinds(kinds: readonly OrgKind[]): Role[] {
  return [...new Set<Role>(['ORG_ADMIN', ...kinds.flatMap((k) => KIND_ROLES[k])])];
}

export const MembershipStatus = {
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
} as const;
export type MembershipStatus = (typeof MembershipStatus)[keyof typeof MembershipStatus];

export const PartnerLinkStatus = {
  PENDING: 'PENDING',
  ACTIVE: 'ACTIVE',
  REVOKED: 'REVOKED',
} as const;
export type PartnerLinkStatus = (typeof PartnerLinkStatus)[keyof typeof PartnerLinkStatus];

export const LotStatus = {
  DRAFT: 'DRAFT',
  ACTIVE: 'ACTIVE',
  IN_TRANSIT: 'IN_TRANSIT',
  DEPLETED: 'DEPLETED',
  QUARANTINED: 'QUARANTINED',
  REJECTED: 'REJECTED',
} as const;
export type LotStatus = (typeof LotStatus)[keyof typeof LotStatus];

export const OriginType = {
  SOURCE: 'SOURCE',
  DERIVED: 'DERIVED',
} as const;
export type OriginType = (typeof OriginType)[keyof typeof OriginType];

export const Form = {
  FRESH: 'FRESH',
  DRIED_WHOLE: 'DRIED_WHOLE',
  CUT: 'CUT',
  POWDER: 'POWDER',
  OTHER: 'OTHER',
} as const;
export type Form = (typeof Form)[keyof typeof Form];

export const PlantPart = {
  ROOT: 'ROOT',
  RHIZOME: 'RHIZOME',
  LEAF: 'LEAF',
  BARK: 'BARK',
  STEM: 'STEM',
  FLOWER: 'FLOWER',
  FRUIT: 'FRUIT',
  SEED: 'SEED',
  WHOLE_PLANT: 'WHOLE_PLANT',
  OTHER: 'OTHER',
} as const;
export type PlantPart = (typeof PlantPart)[keyof typeof PlantPart];

export const OperationType = {
  CREATE: 'CREATE',
  MERGE: 'MERGE',
  SPLIT: 'SPLIT',
  PROCESS: 'PROCESS',
  SAMPLE: 'SAMPLE',
  RECEIVE: 'RECEIVE',
  DISPOSE: 'DISPOSE',
} as const;
export type OperationType = (typeof OperationType)[keyof typeof OperationType];

export const ProcessStep = {
  CLEAN: 'CLEAN',
  SORT: 'SORT',
  DRY: 'DRY',
  CUT: 'CUT',
  GRIND: 'GRIND',
  SIEVE: 'SIEVE',
  BLEND: 'BLEND',
  PACK: 'PACK',
} as const;
export type ProcessStep = (typeof ProcessStep)[keyof typeof ProcessStep];

export const LossCategory = {
  MOISTURE: 'MOISTURE',
  FOREIGN_MATTER: 'FOREIGN_MATTER',
  DUST: 'DUST',
  SPILLAGE: 'SPILLAGE',
  TRANSIT_DAMAGE: 'TRANSIT_DAMAGE',
  TRANSIT_SHORTAGE: 'TRANSIT_SHORTAGE',
  OTHER: 'OTHER',
} as const;
export type LossCategory = (typeof LossCategory)[keyof typeof LossCategory];

export const TransferStatus = {
  DISPATCHED: 'DISPATCHED',
  RECEIVED: 'RECEIVED',
  RECEIVED_WITH_DISCREPANCY: 'RECEIVED_WITH_DISCREPANCY',
  CANCELLED: 'CANCELLED',
} as const;
export type TransferStatus = (typeof TransferStatus)[keyof typeof TransferStatus];

export const SampleStatus = {
  CREATED: 'CREATED',
  SENT: 'SENT',
  RECEIVED: 'RECEIVED',
  REJECTED: 'REJECTED',
  CONSUMED: 'CONSUMED',
} as const;
export type SampleStatus = (typeof SampleStatus)[keyof typeof SampleStatus];

export const TestOrderStatus = {
  REQUESTED: 'REQUESTED',
  ACCEPTED: 'ACCEPTED',
  REJECTED: 'REJECTED',
  IN_PROGRESS: 'IN_PROGRESS',
  SUBMITTED: 'SUBMITTED',
  SIGNED: 'SIGNED',
  CANCELLED: 'CANCELLED',
} as const;
export type TestOrderStatus = (typeof TestOrderStatus)[keyof typeof TestOrderStatus];

export const ResultSetStatus = {
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  RETURNED: 'RETURNED',
  SIGNED: 'SIGNED',
  SUPERSEDED: 'SUPERSEDED',
} as const;
export type ResultSetStatus = (typeof ResultSetStatus)[keyof typeof ResultSetStatus];

export const QaReviewStatus = {
  OPEN: 'OPEN',
  DECIDED: 'DECIDED',
  CANCELLED: 'CANCELLED',
} as const;
export type QaReviewStatus = (typeof QaReviewStatus)[keyof typeof QaReviewStatus];

export const DispositionKind = {
  ACCEPT: 'ACCEPT',
  QUARANTINE: 'QUARANTINE',
  REJECT: 'REJECT',
} as const;
export type DispositionKind = (typeof DispositionKind)[keyof typeof DispositionKind];

export const SpecVersionStatus = {
  DRAFT: 'DRAFT',
  APPROVED: 'APPROVED',
  RETIRED: 'RETIRED',
} as const;
export type SpecVersionStatus = (typeof SpecVersionStatus)[keyof typeof SpecVersionStatus];

export const LimitType = {
  MAX: 'MAX',
  MIN: 'MIN',
  RANGE: 'RANGE',
  REPORT_ONLY: 'REPORT_ONLY',
} as const;
export type LimitType = (typeof LimitType)[keyof typeof LimitType];

export const Requirement = {
  REQUIRED: 'REQUIRED',
  OPTIONAL: 'OPTIONAL',
} as const;
export type Requirement = (typeof Requirement)[keyof typeof Requirement];

export const FlagStatus = {
  OPEN: 'OPEN',
  CLEARED: 'CLEARED',
} as const;
export type FlagStatus = (typeof FlagStatus)[keyof typeof FlagStatus];

export const Via = {
  UI: 'UI',
  COPILOT: 'COPILOT',
  SYSTEM: 'SYSTEM',
} as const;
export type Via = (typeof Via)[keyof typeof Via];

export const CopilotTaskStatus = {
  PLANNED: 'PLANNED',
  RUNNING: 'RUNNING',
  WAITING_CONFIRM: 'WAITING_CONFIRM',
  DONE: 'DONE',
  PARTIAL: 'PARTIAL',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
} as const;
export type CopilotTaskStatus = (typeof CopilotTaskStatus)[keyof typeof CopilotTaskStatus];

export const CopilotStepStatus = {
  PENDING: 'PENDING',
  AWAITING_CONFIRM: 'AWAITING_CONFIRM',
  CONFIRMED: 'CONFIRMED',
  DONE: 'DONE',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
  PREPARED: 'PREPARED',
} as const;
export type CopilotStepStatus = (typeof CopilotStepStatus)[keyof typeof CopilotStepStatus];

export const EvidenceLink = {
  LOT: 'LOT',
  TRANSFER: 'TRANSFER',
  SAMPLE: 'SAMPLE',
  TEST_ORDER: 'TEST_ORDER',
  RESULT_SET: 'RESULT_SET',
  QA_REVIEW: 'QA_REVIEW',
  SITE: 'SITE',
} as const;
export type EvidenceLink = (typeof EvidenceLink)[keyof typeof EvidenceLink];

export const SiteType = {
  CULTIVATED: 'CULTIVATED',
  WILD: 'WILD',
} as const;
export type SiteType = (typeof SiteType)[keyof typeof SiteType];

export const PublicPrecision = {
  DISTRICT: 'DISTRICT',
  STATE: 'STATE',
} as const;
export type PublicPrecision = (typeof PublicPrecision)[keyof typeof PublicPrecision];
