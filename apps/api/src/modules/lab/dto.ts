// Lab DTOs (SDD §4.4): a lab sees the sample, the lot's code/material/form and the pinned spec
// version; never the requesting org's other data (no approver, site, collectors or notes).
import {
  DEMO_LABEL,
  gramsToKgString,
  sampleStage,
  type SampleDTO,
  type TestOrderDTO,
} from '@herbproof/shared';

import { toParameterDTO } from '../catalog/service.js';

import type { Prisma } from '../../generated/prisma/client.js';

const lotSelect = {
  id: true,
  code: true,
  form: true,
  material: { select: { botanicalName: true, plantPart: true, commonNames: true } },
} satisfies Prisma.LotSelect;

export const sampleInclude = {
  lot: { select: lotSelect },
  operation: { select: { id: true, code: true, orgId: true } },
  testOrders: {
    orderBy: { id: 'desc' },
    take: 1,
    select: {
      id: true,
      code: true,
      status: true,
      labOrg: { select: { name: true } },
      resultSets: { orderBy: { version: 'desc' }, take: 1, select: { status: true } },
    },
  },
} satisfies Prisma.SampleInclude;
export type SampleRow = Prisma.SampleGetPayload<{ include: typeof sampleInclude }>;

const toLot = (l: SampleRow['lot']) => ({
  id: l.id,
  code: l.code,
  commonName: l.material.commonNames[0] ?? null,
  botanicalName: l.material.botanicalName,
  plantPart: l.material.plantPart,
  form: l.form,
});

/** The org that took the sample owns it (the lot may have moved on since). */
export const sampleOwner = (s: { operation: { orgId: string } }) => s.operation.orgId;

/** Creation time of a uuidv7 id (its first 48 bits are Unix milliseconds). */
export const uuidv7Time = (id: string): Date =>
  new Date(parseInt(id.replace(/-/g, '').slice(0, 12), 16));

export function toSampleDTO(s: SampleRow, viewerOrgId: string): SampleDTO {
  const own = sampleOwner(s) === viewerOrgId;
  const o = s.testOrders[0];
  const order = o
    ? {
        id: o.id,
        code: o.code,
        status: o.status,
        labName: o.labOrg.name,
        latestResultSetStatus: o.resultSets[0]?.status ?? null,
      }
    : null;
  return {
    id: s.id,
    code: s.code,
    status: s.status,
    qtyG: s.qtyG.toString(),
    qtyKg: gramsToKgString(s.qtyG),
    sealId: s.sealId,
    takenAt: s.takenAt.toISOString(),
    lot: toLot(s.lot),
    operationId: own ? s.operation.id : null,
    operationCode: own ? s.operation.code : null,
    testOrder: own ? order : null,
    stage: sampleStage(s.status, order),
  };
}

export const testOrderInclude = {
  sample: { include: sampleInclude },
  requestingOrg: { select: { id: true, name: true } },
  labOrg: { select: { id: true, name: true } },
  specVersion: {
    include: {
      spec: { select: { name: true } },
      parameters: { orderBy: { displayOrder: 'asc' } },
    },
  },
  resultSets: {
    orderBy: { version: 'desc' },
    take: 1,
    select: { id: true, version: true, status: true },
  },
} satisfies Prisma.TestOrderInclude;
export type TestOrderRow = Prisma.TestOrderGetPayload<{ include: typeof testOrderInclude }>;

export function toTestOrderDTO(t: TestOrderRow, viewerOrgId: string): TestOrderDTO {
  const latest = t.resultSets[0];
  const v = t.specVersion;
  return {
    id: t.id,
    code: t.code,
    status: t.status,
    requestedAt: uuidv7Time(t.id).toISOString(),
    side: t.labOrgId === viewerOrgId ? 'LAB' : 'REQUESTER',
    requestingOrg: t.requestingOrg,
    labOrg: t.labOrg,
    sample: {
      id: t.sample.id,
      code: t.sample.code,
      qtyKg: gramsToKgString(t.sample.qtyG),
      sealId: t.sample.sealId,
      status: t.sample.status,
    },
    lot: toLot(t.sample.lot),
    spec: {
      id: v.id,
      version: v.version,
      specName: v.spec.name,
      isDemo: v.isDemo,
      demoLabel: v.isDemo ? DEMO_LABEL : null,
      parameters: v.parameters.map(toParameterDTO),
    },
    rejectReason: t.rejectReason,
    parentTestOrderId: t.parentTestOrderId,
    retestReason: t.retestReason,
    latestResultSet: latest
      ? { id: latest.id, version: latest.version, status: latest.status }
      : null,
  };
}
