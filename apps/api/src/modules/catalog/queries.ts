// Catalog queries (SDD §12.4): material.search, material.usage, spec.list, spec.get, spec.compare.
import { z } from 'zod';

import {
  MaterialSearchInput,
  MaterialSearchOutput,
  MaterialUsageOutput,
  SpecCompareInput,
  SpecCompareOutput,
  SpecGetInput,
  SpecListInput,
  SpecListOutput,
  SpecWithVersionsDTO,
  type SpecParameterDTO,
} from '@herbproof/shared';

import { defineQuery } from '../../core/command/defineQuery.js';

import {
  loadOwnSpec,
  loadOwnVersion,
  toMaterialDTO,
  toVersionDTO,
  versionInclude,
} from './service.js';

const SEARCH_LIMIT = 20;

export const materialSearch = defineQuery({
  name: 'material.search',
  roles: 'ANY_MEMBER',
  input: MaterialSearchInput,
  output: MaterialSearchOutput,
  describe: {
    en: 'Search the material catalog by botanical or common name',
    hi: 'वानस्पतिक या सामान्य नाम से सामग्री खोजें',
    mr: 'वनस्पती किंवा सामान्य नावाने साहित्य शोधा',
  },
  handler: async (_ctx, input, db) => {
    if (!input.q) {
      const rows = await db.material.findMany({
        orderBy: { botanicalName: 'asc' },
        take: SEARCH_LIMIT,
      });
      return { items: rows.map(toMaterialDTO) };
    }
    // Substring match on botanical/common/regional names, ranked by trigram similarity (pg_trgm),
    // so "ashwa", "Withania" and "अश्वगंधा" all find Withania somnifera.
    const pattern = `%${input.q.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_')}%`;
    const ids = await db.$queryRaw<{ id: string }[]>`
      SELECT m."id"
      FROM "material" m
      WHERE m."botanical_name" ILIKE ${pattern}
         OR array_to_string(m."common_names", ' ') ILIKE ${pattern}
         OR m."regional_names"::text ILIKE ${pattern}
         OR similarity(m."botanical_name", ${input.q}) > 0.3
      ORDER BY greatest(
                 similarity(m."botanical_name", ${input.q}),
                 similarity(array_to_string(m."common_names", ' '), ${input.q})
               ) DESC,
               m."botanical_name" ASC
      LIMIT ${SEARCH_LIMIT}`;
    const rows = await db.material.findMany({ where: { id: { in: ids.map((r) => r.id) } } });
    const byId = new Map(rows.map((r) => [r.id, r]));
    return {
      items: ids.flatMap((r) => {
        const m = byId.get(r.id);
        return m ? [toMaterialDTO(m)] : [];
      }),
    };
  },
  copilot: { expose: true },
});

const specSelect = {
  id: true,
  orgId: true,
  form: true,
  name: true,
  createdAt: true,
  material: { select: { id: true, botanicalName: true, plantPart: true } },
} as const;

export const specList = defineQuery({
  name: 'spec.list',
  roles: 'ANY_MEMBER',
  input: SpecListInput,
  output: SpecListOutput,
  describe: {
    en: "List your organisation's specifications",
    hi: 'अपने संगठन के विनिर्देशों की सूची',
    mr: 'तुमच्या संस्थेच्या विनिर्देशांची यादी',
  },
  handler: async (ctx, input, db) => {
    const specs = await db.spec.findMany({
      where: { orgId: ctx.orgId, ...(input.materialId && { materialId: input.materialId }) },
      orderBy: { createdAt: 'desc' },
      select: { ...specSelect, versions: { select: { version: true, status: true } } },
    });
    return {
      items: specs.map(({ versions, createdAt, ...s }) => ({
        ...s,
        createdAt: createdAt.toISOString(),
        approvedVersion: versions.find((v) => v.status === 'APPROVED')?.version ?? null,
        latestVersion: versions.reduce<number | null>(
          (m, v) => (m === null || v.version > m ? v.version : m),
          null,
        ),
      })),
    };
  },
  copilot: { expose: true },
});

export const specGet = defineQuery({
  name: 'spec.get',
  roles: 'ANY_MEMBER',
  input: SpecGetInput,
  output: SpecWithVersionsDTO,
  describe: {
    en: 'Show a specification with all its versions and parameters',
    hi: 'विनिर्देश उसके सभी संस्करणों और पैरामीटरों के साथ दिखाएँ',
    mr: 'विनिर्देश त्याच्या सर्व आवृत्त्या आणि पॅरामीटरसह दाखवा',
  },
  handler: async (ctx, input, db) => {
    await loadOwnSpec(db, ctx.orgId, input.specId);
    const spec = await db.spec.findUniqueOrThrow({
      where: { id: input.specId },
      select: {
        ...specSelect,
        versions: { orderBy: { version: 'desc' }, include: versionInclude },
      },
    });
    return {
      ...spec,
      createdAt: spec.createdAt.toISOString(),
      versions: spec.versions.map(toVersionDTO),
    };
  },
  copilot: { expose: true },
});

const COMPARED_FIELDS = [
  'name',
  'unit',
  'method',
  'limitType',
  'min',
  'max',
  'requirement',
] as const;

export const specCompare = defineQuery({
  name: 'spec.compare',
  roles: 'ANY_MEMBER',
  input: SpecCompareInput,
  output: SpecCompareOutput,
  describe: {
    en: 'Compare two spec versions: added, removed and changed parameters',
    hi: 'दो विनिर्देश संस्करणों की तुलना: जोड़े, हटाए और बदले गए पैरामीटर',
    mr: 'दोन विनिर्देश आवृत्त्यांची तुलना: जोडलेले, काढलेले आणि बदललेले पॅरामीटर',
  },
  handler: async (ctx, input, db) => {
    const [a, b] = await Promise.all([
      loadOwnVersion(db, ctx.orgId, input.versionA),
      loadOwnVersion(db, ctx.orgId, input.versionB),
    ]);
    const A = toVersionDTO(a);
    const B = toVersionDTO(b);
    const byCode = (ps: SpecParameterDTO[]) => new Map(ps.map((p) => [p.code, p]));
    const mapA = byCode(A.parameters);
    const mapB = byCode(B.parameters);

    const added = B.parameters.filter((p) => !mapA.has(p.code));
    const removed = A.parameters.filter((p) => !mapB.has(p.code));
    const changed = B.parameters.flatMap((pb) => {
      const pa = mapA.get(pb.code);
      if (!pa) return [];
      return COMPARED_FIELDS.filter((f) => pa[f] !== pb[f]).map((f) => ({
        code: pb.code,
        field: f,
        from: pa[f],
        to: pb[f],
      }));
    });
    return {
      versionA: { id: A.id, version: A.version },
      versionB: { id: B.id, version: B.version },
      added,
      removed,
      changed,
    };
  },
  copilot: { expose: true },
});

export const materialUsage = defineQuery({
  name: 'material.usage',
  roles: 'ANY_MEMBER',
  input: z.object({}),
  output: MaterialUsageOutput,
  describe: {
    en: 'Count the lots of each material your organisation holds',
    hi: 'आपके संगठन के पास हर सामग्री के कितने लॉट हैं, गिनें',
    mr: 'तुमच्या संस्थेकडे प्रत्येक साहित्याचे किती लॉट आहेत ते मोजा',
  },
  handler: async (ctx, _input, db) => {
    const rows = await db.lot.groupBy({
      by: ['materialId'],
      where: { holderOrgId: ctx.orgId },
      _count: { _all: true },
    });
    return { items: rows.map((r) => ({ materialId: r.materialId, lots: r._count._all })) };
  },
  copilot: { expose: true },
});
