// Direct-to-DB test world for command-level tests: orgs, partner links, materials, approved spec
// versions and lots, plus a Ctx builder. Commands themselves are always run through runCommand.
import { v7 as uuidv7 } from 'uuid';

import { orderedPair } from '../../src/core/authz/policies.js';
import { ALL_ROLES } from '../../src/core/authz/roles.js';
import { prisma } from '../../src/db/prisma.js';

import type { Ctx } from '../../src/core/command/types.js';
import type { OrgKind, Role } from '../../src/generated/prisma/enums.js';

export interface Actor {
  orgId: string;
  userId: string;
  name: string;
}

export async function newUser(label = 'U'): Promise<string> {
  const id = uuidv7();
  await prisma.user.create({ data: { id, name: `${label} user`, email: `w-${id}@test.local` } });
  return id;
}

export async function newOrg(name: string, kinds: OrgKind[] = ['PROCESSOR']): Promise<Actor> {
  const userId = await newUser(name);
  const orgId = uuidv7();
  const full = `${name} ${orgId.slice(-4)}`;
  await prisma.organization.create({
    data: { id: orgId, slug: `w-${orgId}`, name: full, kinds, createdBy: userId },
  });
  await prisma.membership.create({ data: { id: uuidv7(), orgId, userId, roles: [...ALL_ROLES] } });
  return { orgId, userId, name: full };
}

/** Another member of the same org (for segregation-of-duties tests). */
export async function colleague(a: Actor, roles: Role[] = [...ALL_ROLES]): Promise<Actor> {
  const userId = await newUser('Colleague');
  await prisma.membership.create({ data: { id: uuidv7(), orgId: a.orgId, userId, roles } });
  return { ...a, userId };
}

export function ctxOf(a: Actor, roles: Role[] = [...ALL_ROLES], via: Ctx['via'] = 'UI'): Ctx {
  return {
    requestId: uuidv7(),
    user: { id: a.userId, name: 'W', locale: 'en' },
    orgId: a.orgId,
    roles,
    isSandbox: false,
    via,
  };
}

export async function partner(
  a: Actor,
  b: Actor,
  status: 'ACTIVE' | 'PENDING' | 'REVOKED' = 'ACTIVE',
) {
  const [orgAId, orgBId] = orderedPair(a.orgId, b.orgId);
  return prisma.partnerLink.create({
    data: { id: uuidv7(), orgAId, orgBId, status, requestedByOrg: a.orgId },
  });
}

export async function material(): Promise<string> {
  const letters =
    uuidv7()
      .replace(/[^a-f]/g, '')
      .slice(0, 8) || 'abc';
  return (
    await prisma.material.create({
      data: { id: uuidv7(), botanicalName: `Withania w${letters}`, plantPart: 'ROOT' },
    })
  ).id;
}

export interface ParamSeed {
  code: string;
  limitType: 'MAX' | 'MIN' | 'RANGE' | 'REPORT_ONLY';
  min?: string;
  max?: string;
  unit?: string;
  method?: string;
  requirement?: 'REQUIRED' | 'OPTIONAL';
}

export const DEFAULT_PARAMS: ParamSeed[] = [
  { code: 'LOD', limitType: 'MAX', max: '10', unit: '%', method: 'Gravimetric' },
  { code: 'WITHANOLIDES', limitType: 'MIN', min: '0.3', unit: '%', method: 'HPLC' },
  { code: 'PB', limitType: 'MAX', max: '10', unit: 'ppm', method: 'ICP-MS' },
];

/** A spec with one version in the given status (APPROVED by default) and its parameters. */
export async function specVersion(
  org: Actor,
  materialId: string,
  opts: {
    form?: 'FRESH' | 'DRIED_WHOLE' | 'POWDER';
    status?: 'DRAFT' | 'APPROVED' | 'RETIRED';
    params?: ParamSeed[];
    version?: number;
  } = {},
) {
  const spec = await prisma.spec.create({
    data: {
      id: uuidv7(),
      orgId: org.orgId,
      materialId,
      form: opts.form ?? 'DRIED_WHOLE',
      name: 'Ashwagandha root',
    },
  });
  const v = await prisma.specVersion.create({
    data: {
      id: uuidv7(),
      specId: spec.id,
      version: opts.version ?? 1,
      status: opts.status ?? 'APPROVED',
      ...(opts.status !== 'DRAFT' && { approvedBy: org.userId, approvedAt: new Date() }),
    },
  });
  const params = opts.params ?? DEFAULT_PARAMS;
  await prisma.specParameter.createMany({
    data: params.map((p, i) => ({
      id: uuidv7(),
      specVersionId: v.id,
      code: p.code,
      name: p.code,
      unit: p.unit ?? '%',
      method: p.method ?? 'M',
      limitType: p.limitType,
      min: p.min ?? null,
      max: p.max ?? null,
      requirement: p.requirement ?? 'REQUIRED',
      displayOrder: i,
    })),
  });
  return { specId: spec.id, versionId: v.id };
}

export async function lot(
  org: Actor,
  materialId: string,
  qtyG = 100_000n,
  over: Record<string, unknown> = {},
) {
  return prisma.lot.create({
    data: {
      id: uuidv7(),
      code: `LOT-W-${uuidv7().slice(-10)}`,
      holderOrgId: org.orgId,
      originOrgId: org.orgId,
      materialId,
      form: 'DRIED_WHOLE',
      qtyG,
      initialQtyG: qtyG,
      status: 'ACTIVE',
      originType: 'SOURCE',
      declaredBy: org.userId,
      ...over,
    },
  });
}

export async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return 'OK';
  } catch (e) {
    const code = (e as { code?: unknown }).code;
    return typeof code === 'string' && code.startsWith('E_') ? code : `OTHER:${String(e)}`;
  }
}
