// Public passport (SDD §12.7, P47). Built ONLY on the strict public lot view (toPublicLot): every
// lot field below comes from a PublicLotDTO. Origin, process and tests are derived summaries with
// no raw values and no personal data. PassportDTO is strict, so a stray key fails.
import { PASSPORT_DISCLAIMER, PassportDTO, paramGroup, type ParamGroup } from '@herbproof/shared';

import { testOrderInclude, toTestOrderDTO } from '../lab/dto.js';
import { evaluate } from '../lab/evaluator.js';
import { resultSetInclude, toResultSetDTO } from '../lab/resultSets.js';
import { upstreamEdges } from '../lineage/service.js';
import { toPercent, upstreamShares } from '../lineage/shares.js';
import { lotInclude, toPublicLotView } from '../lots/dto.js';

import type { Db } from '../../core/command/types.js';
import type { Tx } from '../../db/tx.js';

type Result = PassportDTO['tests'][number]['result'];
const MAIN_GROUPS: ParamGroup[] = ['HEAVY_METALS', 'PHYSICAL', 'MICROBIAL', 'MARKERS'];

/**
 * Lots whose tests describe this lot: itself, then up through single-parent SPLIT/DISPOSE edges
 * (a portion of the same material). A merge or process makes new material: its inputs' tests stop.
 */
async function testedChain(db: Db | Tx, lotId: string): Promise<string[]> {
  const chain = [lotId];
  for (let id = lotId; chain.length < 50;) {
    const parents = await db.lineageEdge.findMany({
      where: { childLotId: id },
      select: { parentLotId: true, operation: { select: { type: true } } },
    });
    const only = parents.length === 1 ? parents[0] : undefined;
    if (!only || (only.operation.type !== 'SPLIT' && only.operation.type !== 'DISPOSE')) break;
    id = only.parentLotId;
    chain.push(id);
  }
  return chain;
}

async function testSummary(db: Db | Tx, lotId: string): Promise<PassportDTO['tests']> {
  const chain = await testedChain(db, lotId);
  const orders = await db.testOrder.findMany({
    where: { status: 'SIGNED', sample: { lotId: { in: chain } } },
    include: testOrderInclude,
  });
  // A signed retest supersedes the order it retested.
  const retested = new Set(
    orders.flatMap((o) => (o.parentTestOrderId ? [o.parentTestOrderId] : [])),
  );
  const verdicts = new Map<ParamGroup, string[]>();
  for (const order of orders.filter((o) => !retested.has(o.id))) {
    const rs = await db.resultSet.findFirst({
      where: { testOrderId: order.id, status: 'SIGNED' },
      orderBy: { version: 'desc' },
      include: resultSetInclude,
    });
    if (!rs) continue;
    const pinned = toTestOrderDTO(order, order.requestingOrgId).spec;
    const e = evaluate(
      { specVersionId: pinned.id, version: pinned.version, parameters: pinned.parameters },
      toResultSetDTO(rs, order.requestingOrgId).results,
    );
    for (const row of e.rows) {
      if (row.verdict === 'NOT_TESTED') continue; // optional and not tested: says nothing
      const g = paramGroup(row.code);
      verdicts.set(g, [...(verdicts.get(g) ?? []), row.verdict]);
    }
  }
  const groups = [...MAIN_GROUPS, ...(verdicts.has('OTHER') ? (['OTHER'] as const) : [])];
  return groups.map((group) => {
    const v = verdicts.get(group) ?? [];
    const result: Result =
      v.length === 0
        ? 'NOT_TESTED'
        : v.includes('NON_CONFORMING')
          ? 'NON_CONFORMING'
          : v.some((x) => x === 'MISSING' || x === 'INCONCLUSIVE')
            ? 'MISSING'
            : 'CONFORMING';
    return { group, result, evidence: v.length > 0 ? ('LAB_SIGNED' as const) : null };
  });
}

export async function buildPassport(
  db: Db | Tx,
  passport: {
    slug: string;
    publishedAt: Date;
    lotId: string;
    org: { name: string; isSandbox: boolean };
  },
): Promise<PassportDTO> {
  const row = await db.lot.findUniqueOrThrow({
    where: { id: passport.lotId },
    include: lotInclude,
  });
  const lot = toPublicLotView(row); // ← the strict public view; nothing else about the lot is used

  let alertSince: string | null = null;
  if (lot.alert === 'RECALLED') alertSince = row.recalledAt?.toISOString() ?? null;
  if (lot.alert === 'UNDER_INVESTIGATION') {
    const first = await db.investigationFlag.findFirst({
      where: { lotId: lot.id, status: 'OPEN' },
      orderBy: { createdAt: 'asc' },
      select: { createdAt: true },
    });
    alertSince = first?.createdAt.toISOString() ?? null;
  }

  // Origin: SOURCE lots (as public views), weighted by their share of this lot's mass.
  const edges = await upstreamEdges(db, lot.id);
  const shares = upstreamShares(lot.id, edges);
  const sourceRows = await db.lot.findMany({
    where: { id: { in: [...shares.keys()] }, originType: 'SOURCE' },
    include: lotInclude,
  });
  const sources = sourceRows.map((s) => ({
    view: toPublicLotView(s),
    share: shares.get(s.id) ?? 0n,
  }));
  const places = new Map<string, { district: string | null; state: string }>();
  let wild = 0n;
  let cultivated = 0n;
  for (const { view, share } of sources) {
    if (view.site)
      places.set(`${view.site.district ?? ''}|${view.site.state}`, {
        district: view.site.district,
        state: view.site.state,
      });
    if (view.cultivation === 'WILD') wild += share;
    if (view.cultivation === 'CULTIVATED') cultivated += share;
  }
  const harvestYears = [
    ...new Set(
      sources.flatMap(({ view }) =>
        view.harvestDate ? [Number(view.harvestDate.slice(0, 4))] : [],
      ),
    ),
  ].sort();

  // Process: how the lot came to be, oldest first (no quantities, no people).
  const lineageIds = [lot.id, ...new Set(edges.map((e) => e.parent))];
  const ops = await db.operation.findMany({
    where: {
      outputs: { some: { lotId: { in: lineageIds } } },
      type: { in: ['MERGE', 'SPLIT', 'PROCESS', 'DISPOSE'] },
    },
    include: {
      _count: { select: { inputs: true, outputs: true } },
      org: { select: { name: true } },
    },
  });
  const receipts = await db.transfer.findMany({
    where: { lotId: { in: lineageIds }, status: { in: ['RECEIVED', 'RECEIVED_WITH_DISCREPANCY'] } },
    include: { toOrg: { select: { name: true } } },
  });
  const KIND = {
    MERGE: 'MERGED',
    SPLIT: 'SPLIT',
    PROCESS: 'PROCESSED',
    DISPOSE: 'DISPOSED',
  } as const;
  const firstCollected = sources
    .map((s) => s.view.submittedAt)
    .filter((x): x is string => x !== null)
    .sort()[0];
  const process: PassportDTO['process'] = [
    ...(sources.length > 0
      ? [
          {
            kind: 'COLLECTED' as const,
            steps: [],
            count: sources.length,
            orgName: null,
            at: firstCollected ?? lot.updatedAt,
          },
        ]
      : []),
    ...ops.map((o) => ({
      kind: KIND[o.type as keyof typeof KIND],
      steps: o.processSteps,
      count: o.type === 'MERGE' ? o._count.inputs : o._count.outputs,
      orgName: o.org.name,
      at: o.performedAt.toISOString(),
    })),
    ...receipts.map((t) => ({
      kind: 'RECEIVED' as const,
      steps: [],
      count: 1,
      orgName: t.toOrg.name,
      at: (t.receivedAt ?? t.dispatchedAt).toISOString(),
    })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  return PassportDTO.parse({
    slug: passport.slug,
    publishedAt: passport.publishedAt.toISOString(),
    issuer: { name: passport.org.name },
    sandbox: passport.org.isSandbox,
    lot: {
      code: lot.code,
      status: lot.status,
      alert: lot.alert,
      alertSince,
      material: {
        botanicalName: lot.material.botanicalName,
        commonNames: lot.material.commonNames,
        plantPart: lot.material.plantPart,
      },
      form: lot.form,
      holderName: lot.holderOrg.name,
    },
    origin: {
      places: [...places.values()],
      wildPct: toPercent(wild),
      cultivatedPct: toPercent(cultivated),
      sourceLotCount: sources.length,
      harvestYears,
    },
    process,
    tests: await testSummary(db, lot.id),
    disclaimer: PASSPORT_DISCLAIMER,
  });
}
