// Catalog schemas (SDD §9.2 material/spec/spec_version/spec_parameter, §12.4, §12.6).
import { z } from 'zod';

import { compareDecimal, DECIMAL_RE, normalizeDecimal } from '../decimal.js';
import { Form, LimitType, PlantPart, Requirement, SpecVersionStatus } from '../enums.js';

export const DEMO_LABEL = 'DEMO VALUES — not official pharmacopoeial limits';

/** "Withania somnifera", "Tinospora cordifolia (Willd.) Miers" style: Genus species [qualifiers]. */
export const BOTANICAL_NAME_RE = /^[A-Z][a-z]+ [a-z-]+( [a-z.-]+)*$/;

const text = (max: number) => z.string().trim().min(1).max(max);
const nameList = z.array(z.string().trim().min(1).max(80)).max(20);

/** Lab limit: an exact decimal string; numbers are accepted and turned into strings. */
const limit = z
  .union([z.string().trim(), z.number()])
  .transform((v) => (typeof v === 'number' ? String(v) : v))
  .refine((v) => DECIMAL_RE.test(v), { error: 'Use a plain decimal like 10 or 0.5.' })
  .transform(normalizeDecimal);

// ── Materials ──
export const MaterialCreateInput = z.object({
  botanicalName: z
    .string()
    .trim()
    .regex(BOTANICAL_NAME_RE, { error: 'Use the botanical name as "Genus species".' }),
  commonNames: nameList.default([]),
  regionalNames: z
    .object({ hi: nameList.default([]), mr: nameList.default([]) })
    .default({ hi: [], mr: [] }),
  plantPart: z.enum(PlantPart),
});
export const MaterialDTO = z.object({
  id: z.uuid(),
  botanicalName: z.string(),
  commonNames: z.array(z.string()),
  regionalNames: z.object({ hi: z.array(z.string()), mr: z.array(z.string()) }),
  plantPart: z.enum(PlantPart),
  createdByOrg: z.uuid().nullable(),
  createdAt: z.string(),
});
export const MaterialSearchInput = z.object({ q: z.string().trim().max(80).default('') });
export const MaterialSearchOutput = z.object({ items: z.array(MaterialDTO) });
/** Lots of each material the active org holds (screen 22's "Lots" column). */
export const MaterialUsageOutput = z.object({
  items: z.array(z.object({ materialId: z.uuid(), lots: z.number().int() })),
});

// ── Specs ──
export const SpecCreateInput = z.object({
  materialId: z.uuid(),
  form: z.enum(Form),
  name: text(120),
});

export const SpecParameterInput = z
  .object({
    code: z
      .string()
      .trim()
      // Up to 32 characters: the demo specs carry ALCOHOL_SOLUBLE_EXTRACTIVE (26).
      .regex(/^[A-Z][A-Z0-9_]{0,31}$/, { error: 'Codes are upper case, e.g. PB or TOTAL_ASH.' }),
    name: text(120),
    unit: text(30),
    method: text(120),
    limitType: z.enum(LimitType),
    min: limit.nullable().default(null),
    max: limit.nullable().default(null),
    requirement: z.enum(Requirement),
  })
  .superRefine((p, ctx) => {
    const issue = (path: 'min' | 'max', message: string) => {
      ctx.addIssue({ code: 'custom', path: [path], message });
    };
    switch (p.limitType) {
      case 'MAX':
        if (p.max === null) issue('max', 'A MAX limit needs a maximum.');
        if (p.min !== null) issue('min', 'A MAX limit takes no minimum.');
        break;
      case 'MIN':
        if (p.min === null) issue('min', 'A MIN limit needs a minimum.');
        if (p.max !== null) issue('max', 'A MIN limit takes no maximum.');
        break;
      case 'RANGE':
        if (p.min === null) issue('min', 'A RANGE needs a minimum.');
        if (p.max === null) issue('max', 'A RANGE needs a maximum.');
        if (p.min !== null && p.max !== null && compareDecimal(p.min, p.max) >= 0) {
          issue('max', 'The maximum must be greater than the minimum.');
        }
        break;
      case 'REPORT_ONLY':
        if (p.min !== null) issue('min', 'REPORT_ONLY takes no limits.');
        if (p.max !== null) issue('max', 'REPORT_ONLY takes no limits.');
        break;
    }
  });

export const SpecVersionCreateDraftInput = z.object({
  specId: z.uuid(),
  sourceRef: z.string().trim().max(200).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export const SpecVersionUpdateDraftInput = z
  .object({
    specVersionId: z.uuid(),
    /** Optimistic concurrency (SDD §9.1): the row_version the editor loaded. */
    expectedRowVersion: z.number().int().positive(),
    sourceRef: z.string().trim().max(200).nullable().optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
    effectiveFrom: z.iso.date().nullable().optional(),
    /** Replaces the whole parameter list; order = display order. */
    parameters: z.array(SpecParameterInput).max(60),
  })
  .superRefine((v, ctx) => {
    const seen = new Set<string>();
    v.parameters.forEach((p, i) => {
      if (seen.has(p.code)) {
        ctx.addIssue({
          code: 'custom',
          path: ['parameters', i, 'code'],
          message: `Duplicate code ${p.code}.`,
        });
      }
      seen.add(p.code);
    });
  });

export const SpecVersionRef = z.object({ specVersionId: z.uuid() });
export const SpecVersionApproveInput = SpecVersionRef.extend({
  effectiveFrom: z.iso.date().optional(),
});

export const SpecParameterDTO = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  unit: z.string(),
  method: z.string(),
  limitType: z.enum(LimitType),
  min: z.string().nullable(),
  max: z.string().nullable(),
  requirement: z.enum(Requirement),
  displayOrder: z.number().int(),
});

export const SpecVersionDTO = z.object({
  id: z.uuid(),
  specId: z.uuid(),
  version: z.number().int(),
  status: z.enum(SpecVersionStatus),
  sourceRef: z.string().nullable(),
  isDemo: z.boolean(),
  /** Set whenever isDemo: the seed's limits are never official (SDD §23). */
  demoLabel: z.literal(DEMO_LABEL).nullable(),
  effectiveFrom: z.string().nullable(),
  approvedBy: z.uuid().nullable(),
  approvedAt: z.string().nullable(),
  notes: z.string().nullable(),
  rowVersion: z.number().int(),
  parameters: z.array(SpecParameterDTO),
});

export const SpecDTO = z.object({
  id: z.uuid(),
  orgId: z.uuid(),
  material: z.object({ id: z.uuid(), botanicalName: z.string(), plantPart: z.enum(PlantPart) }),
  form: z.enum(Form),
  name: z.string(),
  createdAt: z.string(),
});
export const SpecWithVersionsDTO = SpecDTO.extend({ versions: z.array(SpecVersionDTO) });

export const SpecListInput = z.object({ materialId: z.uuid().optional() });
export const SpecListOutput = z.object({
  items: z.array(
    SpecDTO.extend({
      approvedVersion: z.number().int().nullable(),
      latestVersion: z.number().int().nullable(),
    }),
  ),
});
export const SpecGetInput = z.object({ specId: z.uuid() });

export const SpecCompareInput = z.object({ versionA: z.uuid(), versionB: z.uuid() });
export const SpecCompareOutput = z.object({
  versionA: z.object({ id: z.uuid(), version: z.number().int() }),
  versionB: z.object({ id: z.uuid(), version: z.number().int() }),
  added: z.array(SpecParameterDTO),
  removed: z.array(SpecParameterDTO),
  changed: z.array(
    z.object({ code: z.string(), field: z.string(), from: z.unknown(), to: z.unknown() }),
  ),
});

export type SpecParameterDTO = z.infer<typeof SpecParameterDTO>;
export type SpecVersionDTO = z.infer<typeof SpecVersionDTO>;
export type MaterialDTO = z.infer<typeof MaterialDTO>;

// ── Starter catalog (onboarding step 4, P58) ──
/** The five default materials a new org is offered; keys match the sandbox catalog seed. */
export const DEFAULT_MATERIAL_KEYS = [
  'ashwagandha',
  'shatavari',
  'giloy',
  'amla',
  'brahmi',
] as const;
export type DefaultMaterialKey = (typeof DEFAULT_MATERIAL_KEYS)[number];
export const DEMO_SPEC_TEMPLATE_NAME = 'API-style heavy metals + microbial (demo)';

export const CatalogSeedDefaultsInput = z
  .object({
    materials: z
      .array(z.enum(DEFAULT_MATERIAL_KEYS))
      .max(DEFAULT_MATERIAL_KEYS.length)
      .transform((k) => [...new Set(k)]),
    specTemplate: z.boolean(),
  })
  .refine((v) => v.materials.length > 0 || v.specTemplate, {
    error: 'Pick at least one material or the spec template.',
  });
export const CatalogSeedDefaultsOutput = z.object({
  materials: z.array(MaterialDTO),
  /** The demo spec (a DRAFT version: approval stays a QA step), or null when not requested. */
  specId: z.uuid().nullable(),
  specVersionId: z.uuid().nullable(),
});
