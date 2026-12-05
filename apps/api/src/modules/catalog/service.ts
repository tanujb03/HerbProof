// Catalog helpers: DTO mapping, ownership checks, unique-violation mapping.
import {
  DEMO_LABEL,
  type MaterialDTO,
  type SpecParameterDTO,
  type SpecVersionDTO,
} from '@herbproof/shared';

import { AppError } from '../../core/errors/AppError.js';

import type { Db } from '../../core/command/types.js';
import type { Tx } from '../../db/tx.js';

type DecimalLike = { toString(): string } | null;

const dec = (v: DecimalLike): string | null => (v === null ? null : v.toString());

export function toMaterialDTO(m: {
  id: string;
  botanicalName: string;
  commonNames: string[];
  regionalNames: unknown;
  plantPart: MaterialDTO['plantPart'];
  createdByOrg: string | null;
  createdAt: Date;
}): MaterialDTO {
  const rn = (m.regionalNames ?? {}) as { hi?: string[]; mr?: string[] };
  return {
    id: m.id,
    botanicalName: m.botanicalName,
    commonNames: m.commonNames,
    regionalNames: { hi: rn.hi ?? [], mr: rn.mr ?? [] },
    plantPart: m.plantPart,
    createdByOrg: m.createdByOrg,
    createdAt: m.createdAt.toISOString(),
  };
}

export function toParameterDTO(p: {
  id: string;
  code: string;
  name: string;
  unit: string;
  method: string;
  limitType: SpecParameterDTO['limitType'];
  min: DecimalLike;
  max: DecimalLike;
  requirement: SpecParameterDTO['requirement'];
  displayOrder: number;
}): SpecParameterDTO {
  return {
    id: p.id,
    code: p.code,
    name: p.name,
    unit: p.unit,
    method: p.method,
    limitType: p.limitType,
    min: dec(p.min),
    max: dec(p.max),
    requirement: p.requirement,
    displayOrder: p.displayOrder,
  };
}

export const versionInclude = { parameters: { orderBy: { displayOrder: 'asc' } } } as const;

export function toVersionDTO(v: {
  id: string;
  specId: string;
  version: number;
  status: SpecVersionDTO['status'];
  sourceRef: string | null;
  isDemo: boolean;
  effectiveFrom: Date | null;
  approvedBy: string | null;
  approvedAt: Date | null;
  notes: string | null;
  rowVersion: number;
  parameters: Parameters<typeof toParameterDTO>[0][];
}): SpecVersionDTO {
  return {
    id: v.id,
    specId: v.specId,
    version: v.version,
    status: v.status,
    sourceRef: v.sourceRef,
    isDemo: v.isDemo,
    demoLabel: v.isDemo ? DEMO_LABEL : null,
    effectiveFrom: v.effectiveFrom ? v.effectiveFrom.toISOString().slice(0, 10) : null,
    approvedBy: v.approvedBy,
    approvedAt: v.approvedAt?.toISOString() ?? null,
    notes: v.notes,
    rowVersion: v.rowVersion,
    parameters: v.parameters.map(toParameterDTO),
  };
}

/** A spec version of the active org, with its spec (R12: other orgs' specs are "not found"). */
export async function loadOwnVersion(db: Db | Tx, orgId: string, specVersionId: string) {
  const v = await db.specVersion.findUnique({
    where: { id: specVersionId },
    include: { ...versionInclude, spec: { select: { orgId: true } } },
  });
  if (v?.spec.orgId !== orgId)
    throw new AppError('E_NOT_FOUND', { message: 'Spec version not found.' });
  return v;
}

export async function loadOwnSpec(db: Db | Tx, orgId: string, specId: string) {
  const s = await db.spec.findUnique({ where: { id: specId } });
  if (s?.orgId !== orgId) throw new AppError('E_NOT_FOUND', { message: 'Spec not found.' });
  return s;
}

/** Prisma unique violation (P2002), optionally on a given constraint/index name. */
export function isUniqueViolation(err: unknown, target?: string): boolean {
  if (typeof err !== 'object' || err === null || !('code' in err) || err.code !== 'P2002')
    return false;
  if (!target) return true;
  return JSON.stringify(err).includes(target);
}
