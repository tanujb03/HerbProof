// Lineage queries (SDD §12.5, P46): lineage.trace (React Flow nodes + edges), lineage.recallImpact.
import {
  LineageTraceDTO,
  LineageTraceInput,
  RecallImpactDTO,
  RecallImpactInput,
  gramsToKgString,
} from '@herbproof/shared';

import { canSeeLot } from '../../core/authz/policies.js';
import { defineQuery } from '../../core/command/defineQuery.js';
import { AppError } from '../../core/errors/AppError.js';

import { downstreamEdges, impactRows, inflowOf, sourceShares, upstreamEdges } from './service.js';
import { ONE, downstreamShares, toPercent, upstreamShares, type Edge } from './shares.js';

import type { Ctx, Db } from '../../core/command/types.js';

/** The lot behind a code, if the active org may see it (SDD §4.4); otherwise not found (R12). */
export async function visibleLotByCode(db: Db, ctx: Ctx, code: string) {
  const lot = await db.lot.findUnique({ where: { code }, select: { id: true, code: true } });
  if (!lot || !(await canSeeLot(db, ctx, lot.id)))
    throw new AppError('E_NOT_FOUND', { message: 'Lot not found.' });
  return lot;
}

/** Shortest number of edges from the focus to every lot, walking `next` (BFS). */
function levels(
  focus: string,
  edges: readonly Edge[],
  next: (e: Edge) => [from: string, to: string],
) {
  const adj = new Map<string, string[]>();
  for (const e of edges) {
    const [from, to] = next(e);
    adj.set(from, [...(adj.get(from) ?? []), to]);
  }
  const level = new Map<string, number>([[focus, 0]]);
  const queue = [focus];
  for (let i = 0; i < queue.length; i++) {
    const lot = queue[i] as string;
    for (const to of adj.get(lot) ?? []) {
      if (!level.has(to)) {
        level.set(to, (level.get(lot) ?? 0) + 1);
        queue.push(to);
      }
    }
  }
  return level;
}

const alertOf = (l: { recalledAt: Date | null; flagged: boolean }) =>
  l.recalledAt
    ? ('RECALLED' as const)
    : l.flagged
      ? ('UNDER_INVESTIGATION' as const)
      : ('NONE' as const);

export const lineageTrace = defineQuery({
  name: 'lineage.trace',
  roles: 'ANY_MEMBER',
  input: LineageTraceInput,
  output: LineageTraceDTO,
  describe: {
    en: 'Trace a lot up to its sources and down to what it became, with each lot’s share',
    hi: 'लॉट को उसके स्रोतों तक और आगे बने उत्पादों तक ट्रेस करें, हर लॉट के हिस्से के साथ',
    mr: 'लॉट त्याच्या स्रोतांपर्यंत आणि पुढील उत्पादनांपर्यंत शोधा, प्रत्येक लॉटच्या वाट्यासह',
  },
  handler: async (ctx, input, db) => {
    const focus = await visibleLotByCode(db, ctx, input.code);
    // Shares come from the full closure; only the display is cut to `depth` levels.
    const up = input.direction === 'DOWN' ? [] : await upstreamEdges(db, focus.id);
    const down = input.direction === 'UP' ? [] : await downstreamEdges(db, focus.id);
    const upShares = upstreamShares(focus.id, up);
    const downShares = downstreamShares(
      focus.id,
      down,
      await inflowOf(db, [...new Set(down.map((e) => e.child))]),
    );
    const upLevel = levels(focus.id, up, (e) => [e.child, e.parent]);
    const downLevel = levels(focus.id, down, (e) => [e.parent, e.child]);

    const shown = new Map<string, number>([[focus.id, 0]]);
    let truncated = false;
    const place = (id: string, l: number, sign: 1 | -1) => {
      if (l === 0) return;
      if (l <= input.depth) shown.set(id, sign * l);
      else truncated = true;
    };
    for (const [id, l] of upLevel) place(id, l, -1);
    for (const [id, l] of downLevel) place(id, l, 1);

    // IMPACT: the recall impact set's other lots (sisters: other products of the ancestors), placed
    // one level below a parent already shown, with the edges among everything shown.
    const sisters = new Set<string>();
    let sisterEdges: Edge[] = [];
    let fromSources = new Map<string, bigint>();
    if (input.scope === 'IMPACT') {
      const impact = new Set((await impactRows(db, focus.id)).map((r) => r.id));
      const inSet = await db.lineageEdge.findMany({
        where: { parentLotId: { in: [...impact] }, childLotId: { in: [...impact] } },
        select: { parentLotId: true, childLotId: true, qtyG: true },
      });
      const all = inSet.map((e) => ({ parent: e.parentLotId, child: e.childLotId, qtyG: e.qtyG }));
      // Breadth-first from the lots already placed; a sister keeps its first (shallowest) level.
      for (let grew = true; grew;) {
        grew = false;
        for (const e of all) {
          const pl = shown.get(e.parent);
          if (pl === undefined || shown.has(e.child) || Math.abs(pl + 1) > input.depth) continue;
          shown.set(e.child, pl + 1);
          sisters.add(e.child);
          grew = true;
        }
      }
      sisterEdges = all.filter((e) => sisters.has(e.child) || sisters.has(e.parent));
      fromSources = await sourceShares(db, focus.id);
    }

    const lots = await db.lot.findMany({
      where: { id: { in: [...shown.keys()] } },
      include: {
        material: { select: { botanicalName: true, commonNames: true, plantPart: true } },
        holderOrg: { select: { name: true } },
        flags: { where: { status: 'OPEN' }, select: { id: true }, take: 1 },
      },
    });
    const ownLot = new Set(lots.filter((l) => l.holderOrgId === ctx.orgId).map((l) => l.id));
    const nodes = lots.map((l) => {
      const own = ownLot.has(l.id);
      const level = shown.get(l.id) ?? 0;
      const sister = sisters.has(l.id);
      const share = sister
        ? fromSources.get(l.id)
        : level < 0
          ? upShares.get(l.id)
          : level > 0
            ? downShares.get(l.id)
            : ONE;
      return {
        lotId: l.id,
        code: l.code,
        botanicalName: l.material.botanicalName,
        commonName: l.material.commonNames[0] ?? null,
        plantPart: l.material.plantPart,
        form: l.form,
        holderName: l.holderOrg.name,
        own,
        status: own ? l.status : null,
        qtyKg: own ? gramsToKgString(l.qtyG) : null,
        alert: alertOf({ recalledAt: l.recalledAt, flagged: l.flags.length > 0 }),
        level,
        relation: sister
          ? ('SISTER' as const)
          : level < 0
            ? ('UP' as const)
            : level > 0
              ? ('DOWN' as const)
              : ('FOCUS' as const),
        contributionShare: toPercent(share ?? 0n),
      };
    });
    nodes.sort((a, b) => a.level - b.level || (a.code ?? '').localeCompare(b.code ?? ''));
    const seen = new Set<string>();
    const edges = [...up, ...down, ...sisterEdges]
      .filter((e) => shown.has(e.parent) && shown.has(e.child))
      .filter((e) => {
        const k = `${e.parent}->${e.child}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .map((e) => ({
        parentLotId: e.parent,
        childLotId: e.child,
        qtyKg: ownLot.has(e.parent) || ownLot.has(e.child) ? gramsToKgString(e.qtyG) : null,
      }));
    return { focusLotId: focus.id, nodes, edges, truncated };
  },
  copilot: { expose: true },
});

export const lineageRecallImpact = defineQuery({
  name: 'lineage.recallImpact',
  roles: 'ANY_MEMBER',
  input: RecallImpactInput,
  output: RecallImpactDTO,
  describe: {
    en: 'Show every lot and organisation a recall of this lot would affect (its sources and their other products)',
    hi: 'इस लॉट की वापसी से प्रभावित हर लॉट और संगठन दिखाएँ',
    mr: 'या लॉटच्या परत मागवण्याने प्रभावित होणारे सर्व लॉट आणि संस्था दाखवा',
  },
  handler: async (ctx, input, db) => {
    const root = await visibleLotByCode(db, ctx, input.code);
    const rows = await impactRows(db, root.id);
    const shares = await sourceShares(db, root.id);
    return {
      rootLotId: root.id,
      rows: rows.map((r) => {
        const own = r.holder_org_id === ctx.orgId;
        return {
          lotId: r.id,
          code: r.code,
          holderName: r.holder_name,
          own,
          status: own ? r.status : null,
          qtyKg: own ? gramsToKgString(r.qty_g) : null,
          alert: alertOf({ recalledAt: r.recalled_at, flagged: r.flagged === true }),
          contributionShare: toPercent(shares.get(r.id) ?? 0n),
        };
      }),
      counts: { lots: rows.length, orgs: new Set(rows.map((r) => r.holder_org_id)).size },
    };
  },
  copilot: { expose: true },
});
