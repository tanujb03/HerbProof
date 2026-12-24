// Demo specs (SDD §23, P48): Ashwagandha root powder for Manufacturer X and Y, Shatavari root powder
// for Y. ALL LIMITS ARE "DEMO VALUES — not official pharmacopoeial limits" (is_demo = true).
import { v7 } from 'uuid';

import { DEMO_LABEL } from '@herbproof/shared';

import { WORLD_AT } from './timeline.js';

import type { Tx } from '../../../db/tx.js';
import type { LimitType } from '../../../generated/prisma/enums.js';

const uuidv7 = () => v7({ msecs: WORLD_AT.getTime() });

interface Param {
  code: string;
  name: string;
  unit: string;
  method: string;
  limitType: LimitType;
  min?: string;
  max?: string;
}

export const DEMO_PARAMS: readonly Param[] = [
  {
    code: 'FOREIGN_MATTER',
    name: 'Foreign matter',
    unit: '%',
    method: 'Visual / sieve',
    limitType: 'MAX',
    max: '2',
  },
  {
    code: 'TOTAL_ASH',
    name: 'Total ash',
    unit: '%',
    method: 'Gravimetric',
    limitType: 'MAX',
    max: '7.0',
  },
  {
    code: 'ACID_INSOLUBLE_ASH',
    name: 'Acid-insoluble ash',
    unit: '%',
    method: 'Gravimetric',
    limitType: 'MAX',
    max: '1.0',
  },
  {
    code: 'LOD',
    name: 'Loss on drying',
    unit: '%',
    method: 'Gravimetric',
    limitType: 'MAX',
    max: '12',
  },
  {
    code: 'ALCOHOL_SOLUBLE_EXTRACTIVE',
    name: 'Alcohol-soluble extractive',
    unit: '%',
    method: 'Gravimetric',
    limitType: 'MIN',
    min: '15',
  },
  {
    code: 'WATER_SOLUBLE_EXTRACTIVE',
    name: 'Water-soluble extractive',
    unit: '%',
    method: 'Gravimetric',
    limitType: 'MIN',
    min: '10',
  },
  { code: 'PB', name: 'Lead (Pb)', unit: 'ppm', method: 'ICP-MS', limitType: 'MAX', max: '10.0' },
  { code: 'CD', name: 'Cadmium (Cd)', unit: 'ppm', method: 'ICP-MS', limitType: 'MAX', max: '0.3' },
  { code: 'AS', name: 'Arsenic (As)', unit: 'ppm', method: 'ICP-MS', limitType: 'MAX', max: '3.0' },
  { code: 'HG', name: 'Mercury (Hg)', unit: 'ppm', method: 'ICP-MS', limitType: 'MAX', max: '1.0' },
  {
    code: 'TAMC',
    name: 'Total aerobic microbial count',
    unit: 'cfu/g',
    method: 'Plate count',
    limitType: 'MAX',
    max: '100000',
  },
  // "Absent": the evaluator has no text limits, so absence is 0 detected per 25 g (enforced, not just reported).
  {
    code: 'SALMONELLA',
    name: 'Salmonella (absent in 25 g)',
    unit: 'per 25 g',
    method: 'Enrichment culture',
    limitType: 'MAX',
    max: '0',
  },
  {
    code: 'WITHANOLIDES',
    name: 'Withanolides',
    unit: '%',
    method: 'HPLC',
    limitType: 'REPORT_ONLY',
  },
];

export async function createDemoSpec(
  tx: Tx,
  a: {
    orgId: string;
    materialId: string;
    name: string;
    approvedBy: string;
    params?: readonly Param[];
  },
): Promise<string> {
  const spec = await tx.spec.create({
    data: { id: uuidv7(), orgId: a.orgId, materialId: a.materialId, form: 'POWDER', name: a.name },
  });
  const version = await tx.specVersion.create({
    data: {
      id: uuidv7(),
      specId: spec.id,
      version: 1,
      status: 'APPROVED',
      isDemo: true,
      sourceRef: DEMO_LABEL,
      notes: DEMO_LABEL,
      effectiveFrom: new Date(WORLD_AT.toISOString().slice(0, 10)),
      approvedBy: a.approvedBy,
      approvedAt: WORLD_AT,
    },
  });
  await tx.specParameter.createMany({
    data: (a.params ?? DEMO_PARAMS).map((p, i) => ({
      id: uuidv7(),
      specVersionId: version.id,
      code: p.code,
      name: p.name,
      unit: p.unit,
      method: p.method,
      limitType: p.limitType,
      min: p.min ?? null,
      max: p.max ?? null,
      requirement: 'REQUIRED' as const,
      displayOrder: i,
    })),
  });
  return version.id;
}
