// The sandbox story (SDD §14, §23, P48), replayed through the REAL commands as the characters
// (via SYSTEM). Fixed story codes (COL-A-01, AGG-01, PWD-01, PWD-01A/B, TO-2026-000041, the
// disposition children PWD-01A-R / -Q) come from the runner's seed-only `codeOverride`.
//
// Checkpoint S(k) is recorded BEFORE story step k+1; S9 = after all (the default, "FULL").
import { v7 as uuidv7 } from 'uuid';

import { runCommand } from '../../../core/command/runner.js';
import { ORGS, SITES, USERS, type OrgKey, type UserKey } from '../ids.js';

import { MATERIALS, type MaterialKey } from './catalog.js';
import { mulberry32 } from './prng.js';
import { STORY_TEST_ORDER, type World } from './world.js';

import type { Ctx } from '../../../core/command/types.js';
import type { Role } from '../../../generated/prisma/enums.js';

export type Checkpoint = `S${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}`;

/** A character acting in one of their sandbox orgs, as the seed (SYSTEM). */
function as(user: UserKey, org: OrgKey): Ctx {
  const u = USERS[user];
  const m = u.memberships.find(([o]) => o === org);
  if (!m) throw new Error(`${user} is not a member of ${org}`);
  return {
    requestId: uuidv7(),
    user: { id: u.id, name: u.name, locale: 'en' },
    orgId: ORGS[org].id,
    roles: [...m[1]] as Role[],
    isSandbox: true,
    via: 'SYSTEM',
  };
}

type Data = Record<string, unknown> & { id: string };
async function run<T = Data>(
  name: string,
  input: unknown,
  ctx: Ctx,
  codes?: Record<string, string[]>,
): Promise<T> {
  return (await runCommand(name, input, ctx, codes ? { codeOverride: codes } : {})).data as T;
}

const COA = () =>
  new Uint8Array(
    Buffer.from('%PDF-1.4\n% HerbProof synthetic demo certificate of analysis\n%%EOF\n'),
  );

interface Lot {
  id: string;
  code: string;
  qtyKg: string;
}
type OpOut = { outputs: { lotId: string; code: string }[] };

/** Declare and submit a lot (Asha, in one of her collector groups). */
async function declare(
  org: 'colA' | 'colB' | 'colC',
  w: World,
  material: MaterialKey,
  qtyKg: string,
  harvestDate: string,
  site: keyof typeof SITES,
  code?: string,
): Promise<Lot> {
  const ctx = as('asha', org);
  const draft = await run<{ id: string; rowVersion: number }>(
    'lot.createDraft',
    {
      materialId: w.materials[material],
      form: 'FRESH',
      qtyKg,
      siteId: SITES[site].id,
      harvestDate,
      packageCount: Math.max(1, Math.round(Number(qtyKg) / 30)),
      packageType: 'jute bag',
      collectorNames: ['Asha P.', 'Kamla B.'],
    },
    ctx,
  );
  const lot = await run<{ id: string; code: string }>(
    'lot.submit',
    {
      lotId: draft.id,
      expectedRowVersion: draft.rowVersion,
      qtyKg,
      materialId: w.materials[material],
      siteId: SITES[site].id,
      harvestDate,
    },
    ctx,
    code ? { LOT: [code] } : undefined,
  );
  return { id: lot.id, code: lot.code, qtyKg };
}

/** Ship a lot and receive it in full (or with damage). */
async function ship(
  lotId: string,
  from: [UserKey, OrgKey],
  to: [UserKey, OrgKey],
  receivedKg: string,
  damagedKg = '0',
) {
  const t = await run(
    'transfer.dispatch',
    { lotId, toOrgId: ORGS[to[1]].id, carrierRef: 'MH-15 HP 2026' },
    as(...from),
  );
  await run('transfer.receive', { transferId: t.id, receivedKg, damagedKg }, as(...to));
  return t.id;
}

/** Sample, order, enter, submit and sign lab results for a lot (Shree Labs). */
async function labResults(
  owner: [UserKey, OrgKey],
  lotId: string,
  specVersionId: string,
  results: {
    code: string;
    valueNum?: string;
    valueText?: string;
    loq?: string;
    unit: string;
    method: string;
  }[],
  orderCode?: string,
) {
  const s = await run(
    'sample.create',
    { lotId, qtyKg: '0.5', sealId: `SEAL-${lotId.slice(-6).toUpperCase()}` },
    as(...owner),
  );
  const order = await run<{ id: string; spec: { parameters: { id: string; code: string }[] } }>(
    'testOrder.request',
    { sampleId: s.id, labOrgId: ORGS.shree.id, specVersionId },
    as(...owner),
    orderCode ? { TO: [orderCode] } : undefined,
  );
  await run('sample.send', { sampleId: s.id, testOrderId: order.id }, as(...owner));
  await run('testOrder.accept', { testOrderId: order.id }, as('ravi', 'shree'));
  const pid = new Map(order.spec.parameters.map((p) => [p.code, p.id]));
  const draft = await run<{ id: string; rowVersion: number }>(
    'resultSet.saveDraft',
    {
      testOrderId: order.id,
      results: results.map(({ code, ...r }) => ({ parameterId: pid.get(code) ?? '', ...r })),
    },
    as('ravi', 'shree'),
  );
  const coa = await run(
    'evidence.upload',
    { linkedType: 'TEST_ORDER', linkedId: order.id, fileName: 'CoA-demo.pdf', bytes: COA() },
    as('ravi', 'shree'),
  );
  const submitted = await run<{ id: string; rowVersion: number }>(
    'resultSet.submit',
    { resultSetId: draft.id, expectedRowVersion: draft.rowVersion, coaEvidenceId: coa.id },
    as('ravi', 'shree'),
  );
  return {
    orderId: order.id,
    submitted,
    sign: () =>
      run(
        'resultSet.sign',
        { resultSetId: submitted.id, expectedRowVersion: submitted.rowVersion },
        as('iyer', 'shree'),
      ),
  };
}

const ok = (code: string, valueNum: string, unit: string, method: string) => ({
  code,
  valueNum,
  unit,
  method,
});

/** The healthy Shatavari chain: tested, accepted and published (a "verified" passport). */
async function shatavariChain(w: World) {
  const a = await declare('colC', w, 'shatavari', '60', '2026-10-12', 'colCFarm');
  const b = await declare('colC', w, 'shatavari', '40', '2026-10-14', 'colCFarm');
  await ship(a.id, ['asha', 'colC'], ['sunil', 'agg'], '60');
  await ship(b.id, ['asha', 'colC'], ['sunil', 'agg'], '40');
  const merged = (await run<OpOut>('operation.merge', { lotIds: [a.id, b.id] }, as('sunil', 'agg')))
    .outputs[0];
  if (!merged) throw new Error('shatavari merge');
  const powder = (
    await run<OpOut>(
      'operation.process',
      {
        inputs: [{ lotId: merged.lotId, qtyKg: '100' }],
        steps: ['CLEAN', 'DRY', 'GRIND'],
        outputForm: 'POWDER',
        outputKg: '95',
        losses: [
          { category: 'MOISTURE', qtyKg: '4' },
          { category: 'DUST', qtyKg: '1' },
        ],
      },
      as('sunil', 'agg'),
    )
  ).outputs[0];
  if (!powder) throw new Error('shatavari process');
  await ship(powder.lotId, ['sunil', 'agg'], ['farah', 'my'], '95');
  const lab = await labResults(['farah', 'my'], powder.lotId, w.specs.shatavariY, [
    ok('FOREIGN_MATTER', '0.6', '%', 'Visual / sieve'),
    ok('TOTAL_ASH', '5.1', '%', 'Gravimetric'),
    ok('ACID_INSOLUBLE_ASH', '0.4', '%', 'Gravimetric'),
    ok('LOD', '8.2', '%', 'Gravimetric'),
    ok('ALCOHOL_SOLUBLE_EXTRACTIVE', '18', '%', 'Gravimetric'),
    ok('WATER_SOLUBLE_EXTRACTIVE', '24', '%', 'Gravimetric'),
    ok('PB', '1.2', 'ppm', 'ICP-MS'),
    ok('CD', '0.05', 'ppm', 'ICP-MS'),
    ok('AS', '0.4', 'ppm', 'ICP-MS'),
    ok('HG', '0.02', 'ppm', 'ICP-MS'),
    ok('TAMC', '3200', 'cfu/g', 'Plate count'),
    ok('SALMONELLA', '0', 'per 25 g', 'Enrichment culture'),
  ]);
  await lab.sign();
  const review = await run<{ id: string; rowVersion: number }>(
    'qa.openReview',
    { lotId: powder.lotId, specVersionId: w.specs.shatavariY },
    as('farah', 'my'),
  );
  const decided = await run<{ allocations: { childLotId: string }[] }>(
    'qa.decide',
    {
      reviewId: review.id,
      expectedRowVersion: review.rowVersion,
      reason: 'All parameters within the demo limits',
      allocations: [{ kind: 'ACCEPT', qtyKg: '94.5' }],
    },
    as('farah', 'my'),
  );
  await run('passport.publish', { lotId: decided.allocations[0]?.childLotId }, as('farah', 'my'));
}

/** Run async jobs with at most `n` in flight (the pool has 5 connections). */
async function pool<T>(jobs: (() => Promise<T>)[], n = 4): Promise<T[]> {
  const out: T[] = new Array<T>(jobs.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, jobs.length) }, async () => {
      while (next < jobs.length) {
        const i = next++;
        out[i] = await (jobs[i] as () => Promise<T>)();
      }
    }),
  );
  return out;
}

/**
 * ~60 historical lots. The plan (materials, quantities, dates, groups) is fixed by the PRNG
 * (seed 42); the commands then run four at a time. 15 lots are shipped and merged in threes at the
 * aggregator; 3 stay drafts (My Work: "Draft lots to submit").
 */
async function history(w: World) {
  const rand = mulberry32(42);
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)] as T;
  const others = MATERIALS.map((m) => m.key).filter(
    (k) => k !== 'ashwagandha' && k !== 'shatavari',
  );
  const orgs = ['colA', 'colB', 'colC'] as const;
  const day = () =>
    new Date(Date.UTC(2026, 0, 5) + Math.floor(rand() * 290) * 86_400_000)
      .toISOString()
      .slice(0, 10);
  const kg = () =>
    `${String(5 + Math.floor(rand() * 140))}.${String(Math.floor(rand() * 1000)).padStart(3, '0')}`;

  const powders: { lotId: string; material: MaterialKey | undefined }[] = [];
  const groups = Array.from({ length: 5 }, (_, g) => {
    const material = others[g % others.length] as MaterialKey;
    return orgs.map((org) => ({ org, material, qty: kg(), date: day() }));
  });
  const loose = Array.from({ length: 45 }, (_, i) => ({
    org: pick(orgs),
    material: pick(others),
    qty: kg(),
    date: day(),
    draft: i % 15 === 14,
  }));

  await pool(
    groups.map((group, g) => async () => {
      const lots = await pool(
        group.map((l) => () => declare(l.org, w, l.material, l.qty, l.date, l.org)),
        3,
      );
      await pool(
        lots.map(
          (l, i) => () => ship(l.id, ['asha', group[i]?.org ?? 'colA'], ['sunil', 'agg'], l.qtyKg),
        ),
        3,
      );
      const merged = (
        await run<OpOut>('operation.merge', { lotIds: lots.map((l) => l.id) }, as('sunil', 'agg'))
      ).outputs[0];
      // Three of the five merged lots go on to powder at Manufacturer Y (lab history).
      if (merged && g < 3) powders.push(await toPowderAtY(merged.lotId, group[0]?.material, lots));
    }),
    2,
  );
  // The lab history (Manufacturer Y, Shree Labs) and the loose lots (collector groups) touch
  // different orgs and lots: run them side by side.
  await Promise.all([
    labHistory(w, powders),
    pool(
      loose.map((l) => async () => {
        if (l.draft) {
          await run(
            'lot.createDraft',
            {
              materialId: w.materials[l.material],
              form: 'FRESH',
              qtyKg: l.qty,
              siteId: SITES[l.org].id,
              collectorNames: ['Asha P.'],
            },
            as('asha', l.org),
          );
        } else {
          await declare(l.org, w, l.material, l.qty, l.date, l.org);
        }
      }),
    ),
  ]);
}

/** Process a merged history lot into powder at the aggregator and ship it to Manufacturer Y. */
async function toPowderAtY(
  mergedId: string,
  material: MaterialKey | undefined,
  inputs: readonly Lot[],
): Promise<{ lotId: string; material: MaterialKey | undefined }> {
  const inG = inputs.reduce((a, l) => a + BigInt(l.qtyKg.replace('.', '')), 0n);
  const lossG = inG / 25n; // 4 % moisture
  const outKg = (g: bigint) =>
    `${(g / 1000n).toString()}.${(g % 1000n).toString().padStart(3, '0')}`;
  const powder = (
    await run<OpOut>(
      'operation.process',
      {
        inputs: [{ lotId: mergedId, qtyKg: outKg(inG) }],
        steps: ['CLEAN', 'DRY', 'GRIND'],
        outputForm: 'POWDER',
        outputKg: outKg(inG - lossG),
        losses: [{ category: 'MOISTURE', qtyKg: outKg(lossG) }],
      },
      as('sunil', 'agg'),
    )
  ).outputs[0];
  if (!powder) throw new Error('history process');
  await ship(powder.lotId, ['sunil', 'agg'], ['farah', 'my'], outKg(inG - lossG));
  return { lotId: powder.lotId, material };
}

const HISTORY_RESULTS = (pb: string) => [
  ok('FOREIGN_MATTER', '0.8', '%', 'Visual / sieve'),
  ok('TOTAL_ASH', '6.2', '%', 'Gravimetric'),
  ok('ACID_INSOLUBLE_ASH', '0.5', '%', 'Gravimetric'),
  ok('LOD', '7.9', '%', 'Gravimetric'),
  ok('ALCOHOL_SOLUBLE_EXTRACTIVE', '16', '%', 'Gravimetric'),
  ok('WATER_SOLUBLE_EXTRACTIVE', '22', '%', 'Gravimetric'),
  ok('PB', pb, 'ppm', 'ICP-MS'),
  { code: 'CD', loq: '0.2', unit: 'ppm', method: 'ICP-MS', valueText: '< LOQ' },
  ok('AS', '0.6', 'ppm', 'ICP-MS'),
  ok('HG', '0.03', 'ppm', 'ICP-MS'),
  ok('TAMC', '4100', 'cfu/g', 'Plate count'),
  ok('SALMONELLA', '0', 'per 25 g', 'Enrichment culture'),
];

/**
 * Manufacturer Y's lab history (v1.3 density, screens 15–16): 11 samples on the five history
 * powders, spread over every stage — not sent (with and without an order), new at Shree Labs, in
 * progress, submitted for signing, returned, and signed (one non-conforming). Deterministic.
 */
async function labHistory(
  w: World,
  powders: readonly { lotId: string; material: MaterialKey | undefined }[],
) {
  const stages = [
    'TAKEN',
    'REQUESTED',
    'SENT',
    'SENT',
    'ACCEPTED',
    'ACCEPTED',
    'SUBMITTED',
    'RETURNED',
    'SIGNED',
    'SIGNED',
    'SIGNED_FAIL',
  ] as const;
  const farah = as('farah', 'my');
  const ravi = as('ravi', 'shree');
  const iyer = as('iyer', 'shree');
  await pool(
    stages.map((stage, i) => async () => {
      const p = powders[i % powders.length];
      const specVersionId = p?.material ? w.specs.historyY[p.material] : undefined;
      if (!p || !specVersionId) return;
      const s = await run(
        'sample.create',
        {
          lotId: p.lotId,
          qtyKg: i % 2 ? '0.25' : '0.4',
          sealId: `SEAL-H${String(i + 1).padStart(2, '0')}`,
        },
        farah,
      );
      if (stage === 'TAKEN') return;
      const order = await run<{ id: string; spec: { parameters: { id: string; code: string }[] } }>(
        'testOrder.request',
        { sampleId: s.id, labOrgId: ORGS.shree.id, specVersionId },
        farah,
      );
      if (stage === 'REQUESTED') return;
      await run('sample.send', { sampleId: s.id, testOrderId: order.id }, farah);
      if (stage === 'SENT') return;
      await run('testOrder.accept', { testOrderId: order.id }, ravi);
      if (stage === 'ACCEPTED') return;
      const pid = new Map(order.spec.parameters.map((x) => [x.code, x.id]));
      const draft = await run<{ id: string; rowVersion: number }>(
        'resultSet.saveDraft',
        {
          testOrderId: order.id,
          results: HISTORY_RESULTS(stage === 'SIGNED_FAIL' ? '14.2' : '1.4').map(
            ({ code, ...r }) => ({ parameterId: pid.get(code) ?? '', ...r }),
          ),
        },
        ravi,
      );
      const coa = await run(
        'evidence.upload',
        { linkedType: 'TEST_ORDER', linkedId: order.id, fileName: 'CoA-demo.pdf', bytes: COA() },
        ravi,
      );
      const submitted = await run<{ id: string; rowVersion: number }>(
        'resultSet.submit',
        { resultSetId: draft.id, expectedRowVersion: draft.rowVersion, coaEvidenceId: coa.id },
        ravi,
      );
      if (stage === 'SUBMITTED') return;
      if (stage === 'RETURNED') {
        await run(
          'resultSet.return',
          { resultSetId: submitted.id, reason: 'TAMC method missing the dilution factor' },
          iyer,
        );
        return;
      }
      await run(
        'resultSet.sign',
        { resultSetId: submitted.id, expectedRowVersion: submitted.rowVersion },
        iyer,
      );
    }),
    6,
  );
}

/** The base world before the story: the healthy chain and the history. */
export async function baseStory(w: World): Promise<void> {
  // Independent lots (codes are not part of the story's fixed set): run side by side.
  await Promise.all([shatavariChain(w), history(w)]);
}

const checkpoint = (c: Checkpoint) =>
  run('sandbox.storyCheckpoint', { checkpoint: c }, as('joseph', 'agg'));

/**
 * The nine story steps (screen 02). Each step also does the "courier" work its stop needs.
 * `upTo` = how many steps to play (0 → state S0, 9 → FULL).
 */
export async function playStory(w: World, upTo: number): Promise<void> {
  const ctx = {
    colA: undefined as Lot | undefined,
    agg: undefined as string | undefined,
    pwd: undefined as string | undefined,
    a: '',
    b: '',
    ta: '',
    tb: '',
    order: '',
    submitted: { id: '', rowVersion: 0 },
  };
  const steps: (() => Promise<void>)[] = [
    // 1 · Asha records the harvest.
    async () => {
      ctx.colA = await declare('colA', w, 'ashwagandha', '120', '2026-11-02', 'colA', 'COL-A-01');
    },
    // 2 · The other two bags arrive; all three ship to the mill; Sunil merges AGG-01 (300 kg).
    async () => {
      const b = await declare('colB', w, 'ashwagandha', '100', '2026-11-03', 'colB', 'COL-B-01');
      const c = await declare('colC', w, 'ashwagandha', '80', '2026-11-03', 'colC', 'COL-C-01');
      const a = ctx.colA as Lot;
      await ship(a.id, ['asha', 'colA'], ['sunil', 'agg'], '120');
      await ship(b.id, ['asha', 'colB'], ['sunil', 'agg'], '100');
      await ship(c.id, ['asha', 'colC'], ['sunil', 'agg'], '80');
      ctx.agg = (
        await run<OpOut>('operation.merge', { lotIds: [a.id, b.id, c.id] }, as('sunil', 'agg'), {
          LOT: ['AGG-01'],
        })
      ).outputs[0]?.lotId;
    },
    // 3 · Clean, dry, grind: 300 → 285 (foreign matter 12, moisture 3).
    async () => {
      ctx.pwd = (
        await run<OpOut>(
          'operation.process',
          {
            inputs: [{ lotId: ctx.agg, qtyKg: '300' }],
            steps: ['CLEAN', 'DRY', 'GRIND'],
            outputForm: 'POWDER',
            outputKg: '285',
            losses: [
              { category: 'FOREIGN_MATTER', qtyKg: '12' },
              { category: 'MOISTURE', qtyKg: '3' },
            ],
          },
          as('sunil', 'agg'),
          { LOT: ['PWD-01'] },
        )
      ).outputs[0]?.lotId;
    },
    // 4 · Split 185 / 100 and dispatch to the two manufacturers.
    async () => {
      const out = await run<OpOut>(
        'operation.split',
        { lotId: ctx.pwd, outputsKg: ['185', '100'] },
        as('sunil', 'agg'),
        { LOT: ['PWD-01A', 'PWD-01B'] },
      );
      ctx.a = out.outputs[0]?.lotId ?? '';
      ctx.b = out.outputs[1]?.lotId ?? '';
      ctx.ta = (
        await run(
          'transfer.dispatch',
          { lotId: ctx.a, toOrgId: ORGS.mx.id, carrierRef: 'MH-15 HP 2026' },
          as('sunil', 'agg'),
        )
      ).id;
      ctx.tb = (
        await run(
          'transfer.dispatch',
          { lotId: ctx.b, toOrgId: ORGS.my.id, carrierRef: 'GJ-01 HP 2026' },
          as('sunil', 'agg'),
        )
      ).id;
    },
    // 5 · Meera receives 180 + 5 damaged; Farah receives 100.
    async () => {
      await run(
        'transfer.receive',
        {
          transferId: ctx.ta,
          receivedKg: '180',
          damagedKg: '5',
          conditionNote: 'Two bags torn in transit',
        },
        as('meera', 'mx'),
      );
      await run('transfer.receive', { transferId: ctx.tb, receivedKg: '100' }, as('farah', 'my'));
    },
    // 6 · Sample 0.5 kg → TO-2026-000041 at Shree; Ravi enters and submits (lead 14.2 ppm).
    async () => {
      const lab = await labResults(
        ['meera', 'mx'],
        ctx.a,
        w.specs.ashwaX,
        [
          ok('PB', '14.2', 'ppm', 'ICP-MS'),
          { code: 'CD', valueText: '< LOQ', loq: '0.2', unit: 'ppm', method: 'ICP-MS' },
          ok('AS', '1.1', 'ppm', 'ICP-MS'),
          ok('HG', '0.3', 'ppm', 'ICP-MS'),
          ok('WITHANOLIDES', '0.38', '%', 'HPLC'),
        ],
        STORY_TEST_ORDER,
      );
      ctx.order = lab.orderId;
      ctx.submitted = lab.submitted;
    },
    // 7 · Dr Iyer signs.
    async () => {
      await run(
        'resultSet.sign',
        { resultSetId: ctx.submitted.id, expectedRowVersion: ctx.submitted.rowVersion },
        as('iyer', 'shree'),
      );
    },
    // 8 · Meera decides 150 reject + 29.5 quarantine, then raises the investigation.
    async () => {
      const review = await run<{ id: string; rowVersion: number }>(
        'qa.openReview',
        { lotId: ctx.a, specVersionId: w.specs.ashwaX },
        as('meera', 'mx'),
      );
      await run(
        'qa.decide',
        {
          reviewId: review.id,
          expectedRowVersion: review.rowVersion,
          reason: 'Lead 14.2 ppm is over the demo limit of 10 ppm',
          allocations: [
            { kind: 'REJECT', qtyKg: '150' },
            { kind: 'QUARANTINE', qtyKg: '29.5' },
          ],
        },
        as('meera', 'mx'),
        { LOT: ['PWD-01A-R', 'PWD-01A-Q'] },
      );
      await run(
        'investigation.raise',
        { rootLotId: ctx.a, reason: 'Lead 14.2 ppm in PWD-01A; checking related lots' },
        as('meera', 'mx'),
      );
    },
    // 9 · Farah reviews the flag on PWD-01B: a read, nothing to replay.
    async () => {},
  ];
  for (let i = 0; i < Math.min(upTo, 9); i++) {
    await checkpoint(`S${String(i)}` as Checkpoint);
    await steps[i]?.();
  }
  await checkpoint(`S${String(Math.min(upTo, 9))}` as Checkpoint);
}
