// P46 performance: 2,000 lots in a random DAG; lineage.trace and recallImpact p95 < 200 ms locally.
// Results are written to test-results/lineage-perf.json (and recorded in docs/progress.md).
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import fc from 'fast-check';
import { v7 as uuidv7 } from 'uuid';
import { beforeAll, describe, expect, it } from 'vitest';

import '../src/modules/index.js';
import { runQuery } from '../src/core/command/runner.js';
import { prisma } from '../src/db/prisma.js';
import { clearImpactCache } from '../src/modules/lineage/cache.js';

import { ctxOf, material, newOrg, type Actor } from './helpers/world.js';

const LOTS = 2000;
const LAYER = 250;
const RUNS = 60;
const LIMIT_MS = process.env.CI ? 1000 : 200; // the target is local; shared CI runners are slower

let org: Actor;
const codes: string[] = [];

function pct(ms: number[], p: number): number {
  const s = [...ms].sort((a, b) => a - b);
  return (
    Math.round((s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)] ?? 0) * 10) / 10
  );
}

beforeAll(async () => {
  org = await newOrg('Perf');
  const mat = await material();
  // Deterministic random DAG shaped like real supply chains: 8 layers of 250 lots (sources →
  // merges → processing → splits → dispositions …); every lot after the first layer takes 1–3
  // parents from the layer below, so related sets fan out across whole layers.
  const rand = fc.sample(fc.integer({ min: 0, max: 1_000_000 }), { numRuns: LOTS * 4, seed: 42 });
  let r = 0;
  const next = () => rand[r++ % rand.length] ?? 0;
  const ids = Array.from({ length: LOTS }, () => uuidv7());
  const tag = uuidv7().slice(-6);
  await prisma.lot.createMany({
    data: ids.map((id, i) => {
      const code = `LOT-PERF-${tag}-${String(i).padStart(5, '0')}`;
      codes.push(code);
      return {
        id,
        code,
        holderOrgId: org.orgId,
        originOrgId: org.orgId,
        materialId: mat,
        form: 'DRIED_WHOLE' as const,
        qtyG: 10_000n,
        initialQtyG: 10_000n,
        status: 'ACTIVE' as const,
        originType: i < LAYER ? ('SOURCE' as const) : ('DERIVED' as const),
        declaredBy: org.userId,
      };
    }),
  });
  const op = await prisma.operation.create({
    data: {
      id: uuidv7(),
      code: `OP-PERF-${tag}`,
      type: 'MERGE',
      orgId: org.orgId,
      performedBy: org.userId,
    },
  });
  const edges = new Map<
    string,
    { parentLotId: string; childLotId: string; operationId: string; qtyG: bigint }
  >();
  for (let i = LAYER; i < LOTS; i++) {
    const below = Math.floor(i / LAYER) - 1;
    const parents = 1 + (next() % 3);
    for (let k = 0; k < parents; k++) {
      const p = below * LAYER + (next() % LAYER);
      const key = `${String(p)}-${String(i)}`;
      edges.set(key, {
        parentLotId: ids[p] ?? '',
        childLotId: ids[i] ?? '',
        operationId: op.id,
        qtyG: BigInt(1 + (next() % 5000)),
      });
    }
  }
  await prisma.lineageEdge.createMany({ data: [...edges.values()] });
}, 120_000);

describe('lineage performance (2,000-lot random DAG)', () => {
  it(`trace and recall impact p95 < ${String(LIMIT_MS)} ms`, async () => {
    const ctx = ctxOf(org);
    const pick = fc.sample(fc.integer({ min: 0, max: LOTS - 1 }), { numRuns: RUNS, seed: 7 });
    const time = async (fn: () => Promise<unknown>) => {
      const t0 = performance.now();
      await fn();
      return performance.now() - t0;
    };
    const traceMs: number[] = [];
    const impactMs: number[] = [];
    let impactSize = 0;
    for (const i of pick) {
      const code = codes[i] ?? '';
      traceMs.push(
        await time(() => runQuery('lineage.trace', { code, direction: 'BOTH', depth: 3 }, ctx)),
      );
      clearImpactCache(); // measure the query, not the cache
      impactMs.push(
        await time(async () => {
          const r = (await runQuery('lineage.recallImpact', { code }, ctx)).data as {
            counts: { lots: number };
          };
          impactSize = Math.max(impactSize, r.counts.lots);
        }),
      );
    }
    const result = {
      at: new Date().toISOString(),
      lots: LOTS,
      runs: RUNS,
      trace: { p50: pct(traceMs, 50), p95: pct(traceMs, 95) },
      recallImpact: {
        p50: pct(impactMs, 50),
        p95: pct(impactMs, 95),
        largestImpactSet: impactSize,
      },
    };
    mkdirSync(fileURLToPath(new URL('../test-results', import.meta.url)), { recursive: true });
    writeFileSync(
      fileURLToPath(new URL('../test-results/lineage-perf.json', import.meta.url)),
      JSON.stringify(result, null, 2),
    );
    expect(result.trace.p95).toBeLessThan(LIMIT_MS);
    expect(result.recallImpact.p95).toBeLessThan(LIMIT_MS);
  }, 300_000);
});
