// The sandbox story (SDD §14, §23, P48), replayed through the REAL commands as the characters
// (via SYSTEM). Fixed story codes (COL-A-01, AGG-01, PWD-01, PWD-01A/B, TO-2026-000041, the
// disposition children PWD-01A-R / -Q) come from the runner's seed-only `codeOverride`.
//
// Checkpoint S(k) is recorded BEFORE story step k+1; S9 = after all (the default, "FULL").
//
// Time (chapter 09c): every command replays at a past instant from the Timeline (see timeline.ts),
// so the history covers the last 3–4 weeks in a believable order — harvest, transport, milling,
// sampling, 1–4 days at the lab, signature, QA — and the story itself ends yesterday.
import { v7 as uuidv7 } from 'uuid';

import { runCommand } from '../../../core/command/runner.js';
import { ORGS, SITES, USERS, type OrgKey, type UserKey } from '../ids.js';

import { MATERIALS, type MaterialKey } from './catalog.js';
import { mulberry32 } from './prng.js';
import { HISTORY_DAYS, type Timeline } from './timeline.js';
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
  at: Date,
  codes?: Record<string, string[]>,
): Promise<T> {
  return (await runCommand(name, input, ctx, codes ? { codeOverride: codes, at } : { at }))
    .data as T;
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

/** Declare and submit a lot (Asha, in one of her collector groups): draft at `at`, submit 5 min on. */
async function declare(
  org: 'colA' | 'colB' | 'colC',
  w: World,
  material: MaterialKey,
  qtyKg: string,
  harvestDate: string,
  site: keyof typeof SITES,
  at: Date,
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
    at,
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
    new Date(at.getTime() + 5 * 60_000),
    code ? { LOT: [code] } : undefined,
  );
  return { id: lot.id, code: lot.code, qtyKg };
}

/** Ship a lot at `sent` and receive it in full at `received`. */
async function ship(
  lotId: string,
  from: [UserKey, OrgKey],
  to: [UserKey, OrgKey],
  receivedKg: string,
  sent: Date,
  received: Date,
) {
  const t = await run(
    'transfer.dispatch',
    { lotId, toOrgId: ORGS[to[1]].id, carrierRef: 'MH-15 HP 2026' },
    as(...from),
    sent,
  );
  await run(
    'transfer.receive',
    { transferId: t.id, receivedKg, damagedKg: '0' },
    as(...to),
    received,
  );
  return t.id;
}

/** When each lab step happens: sampled (taken, ordered, sent), accepted, results submitted, signed. */
interface LabTimes {
  sampled: Date;
  accepted: Date;
  submitted: Date;
  signed: Date;
}

/** Sample, order, enter, submit and sign lab results for a lot (Shree Labs). */
async function labResults(
  times: LabTimes,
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
    times.sampled,
  );
  const order = await run<{ id: string; spec: { parameters: { id: string; code: string }[] } }>(
    'testOrder.request',
    { sampleId: s.id, labOrgId: ORGS.shree.id, specVersionId },
    as(...owner),
    plus(times.sampled, 10),
    orderCode ? { TO: [orderCode] } : undefined,
  );
  await run(
    'sample.send',
    { sampleId: s.id, testOrderId: order.id },
    as(...owner),
    plus(times.sampled, 20),
  );
  await run('testOrder.accept', { testOrderId: order.id }, as('ravi', 'shree'), times.accepted);
  const pid = new Map(order.spec.parameters.map((p) => [p.code, p.id]));
  const draft = await run<{ id: string; rowVersion: number }>(
    'resultSet.saveDraft',
    {
      testOrderId: order.id,
      results: results.map(({ code, ...r }) => ({ parameterId: pid.get(code) ?? '', ...r })),
    },
    as('ravi', 'shree'),
    plus(times.submitted, -40),
  );
  const coa = await run(
    'evidence.upload',
    { linkedType: 'TEST_ORDER', linkedId: order.id, fileName: 'CoA-demo.pdf', bytes: COA() },
    as('ravi', 'shree'),
    plus(times.submitted, -5),
  );
  const submitted = await run<{ id: string; rowVersion: number }>(
    'resultSet.submit',
    { resultSetId: draft.id, expectedRowVersion: draft.rowVersion, coaEvidenceId: coa.id },
    as('ravi', 'shree'),
    times.submitted,
  );
  return {
    orderId: order.id,
    submitted,
    sign: () =>
      run(
        'resultSet.sign',
        { resultSetId: submitted.id, expectedRowVersion: submitted.rowVersion },
        as('iyer', 'shree'),
        times.signed,
      ),
  };
}

/** `minutes` after `t` (negative = before). */
const plus = (t: Date, minutes: number) => new Date(t.getTime() + minutes * 60_000);

const ok = (code: string, valueNum: string, unit: string, method: string) => ({
  code,
  valueNum,
  unit,
  method,
});

/**
 * The healthy Shatavari chain: tested, accepted and published (a "verified" passport). Harvested
 * three weeks ago; milled, sent to Manufacturer Y, tested in 3 days, accepted 11 days ago.
 */
async function shatavariChain(w: World, T: Timeline) {
  const a = await declare('colC', w, 'shatavari', '60', T.day(24), 'colCFarm', T.at(22, 10, 5));
  const b = await declare('colC', w, 'shatavari', '40', T.day(22), 'colCFarm', T.at(21, 11, 30));
  await ship(a.id, ['asha', 'colC'], ['sunil', 'agg'], '60', T.at(21, 15), T.at(20, 11));
  await ship(b.id, ['asha', 'colC'], ['sunil', 'agg'], '40', T.at(21, 15, 10), T.at(20, 11, 15));
  const merged = (
    await run<OpOut>('operation.merge', { lotIds: [a.id, b.id] }, as('sunil', 'agg'), T.at(20, 14))
  ).outputs[0];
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
      T.at(19, 16),
    )
  ).outputs[0];
  if (!powder) throw new Error('shatavari process');
  await ship(powder.lotId, ['sunil', 'agg'], ['farah', 'my'], '95', T.at(18, 10), T.at(16, 12));
  const lab = await labResults(
    {
      sampled: T.at(15, 10),
      accepted: T.at(14, 9, 30),
      submitted: T.at(13, 15, 10),
      signed: T.at(12, 11),
    },
    ['farah', 'my'],
    powder.lotId,
    w.specs.shatavariY,
    [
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
    ],
  );
  await lab.sign();
  const review = await run<{ id: string; rowVersion: number }>(
    'qa.openReview',
    { lotId: powder.lotId, specVersionId: w.specs.shatavariY },
    as('farah', 'my'),
    T.at(11, 10),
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
    T.at(11, 12),
  );
  await run(
    'passport.publish',
    { lotId: decided.allocations[0]?.childLotId },
    as('farah', 'my'),
    T.at(11, 12, 30),
  );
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
 * ~60 historical lots over the last four weeks. The plan (materials, quantities, days, groups) is
 * fixed by the PRNG (seed 42); the commands then run four at a time. 15 lots are shipped and merged
 * in threes at the aggregator; 3 stay drafts (My Work: "Draft lots to submit").
 */
async function history(w: World, T: Timeline) {
  const rand = mulberry32(42);
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)] as T;
  const others = MATERIALS.map((m) => m.key).filter(
    (k) => k !== 'ashwagandha' && k !== 'shatavari',
  );
  const orgs = ['colA', 'colB', 'colC'] as const;
  const kg = () =>
    `${String(5 + Math.floor(rand() * 140))}.${String(Math.floor(rand() * 1000)).padStart(3, '0')}`;
  /** Office hours with the minutes spread a little. */
  const hhmm = () => [8 + Math.floor(rand() * 9), Math.floor(rand() * 12) * 5] as const;

  const powders: { lotId: string; material: MaterialKey | undefined }[] = [];
  // Groups start 27…23 days ago: declared, shipped next day, received and merged the day after;
  // three of them are milled a day later and reach Manufacturer Y two days after that.
  const groups = Array.from({ length: 5 }, (_, g) => {
    const material = others[g % others.length] as MaterialKey;
    const d0 = HISTORY_DAYS - 1 - g;
    return orgs.map((org, i) => ({ org, material, qty: kg(), d0, i, harvest: d0 + 1 + (i % 2) }));
  });
  const loose = Array.from({ length: 45 }, (_, i) => {
    const d = 1 + Math.floor(rand() * (HISTORY_DAYS - 1));
    const [h, m] = hhmm();
    return {
      org: pick(orgs),
      material: pick(others),
      qty: kg(),
      at: T.at(d, h, m),
      harvest: T.day(d + 1 + Math.floor(rand() * 3)),
      draft: i % 15 === 14,
    };
  });

  await pool(
    groups.map((group, g) => async () => {
      const d0 = group[0]?.d0 ?? HISTORY_DAYS - 1;
      const lots = await pool(
        group.map(
          (l) => () =>
            declare(l.org, w, l.material, l.qty, T.day(l.harvest), l.org, T.at(d0, 9 + l.i, 10)),
        ),
        3,
      );
      await pool(
        lots.map(
          (l, i) => () =>
            ship(
              l.id,
              ['asha', group[i]?.org ?? 'colA'],
              ['sunil', 'agg'],
              l.qtyKg,
              T.at(d0 - 1, 10, i * 10),
              T.at(d0 - 2, 11, i * 10),
            ),
        ),
        3,
      );
      const merged = (
        await run<OpOut>(
          'operation.merge',
          { lotIds: lots.map((l) => l.id) },
          as('sunil', 'agg'),
          T.at(d0 - 2, 15),
        )
      ).outputs[0];
      // Three of the five merged lots go on to powder at Manufacturer Y (lab history).
      if (merged && g < 3)
        powders.push(await toPowderAtY(merged.lotId, group[0]?.material, lots, T, d0 - 3));
    }),
    2,
  );
  // The lab history (Manufacturer Y, Shree Labs) and the loose lots (collector groups) touch
  // different orgs and lots: run them side by side.
  await Promise.all([
    labHistory(w, powders, T),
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
            l.at,
          );
        } else {
          await declare(l.org, w, l.material, l.qty, l.harvest, l.org, l.at);
        }
      }),
    ),
  ]);
}

/**
 * Mill a merged history lot into powder at the aggregator on day `d`, ship it to Manufacturer Y the
 * same afternoon; it arrives two days later.
 */
async function toPowderAtY(
  mergedId: string,
  material: MaterialKey | undefined,
  inputs: readonly Lot[],
  T: Timeline,
  d: number,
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
      T.at(d, 11),
    )
  ).outputs[0];
  if (!powder) throw new Error('history process');
  await ship(
    powder.lotId,
    ['sunil', 'agg'],
    ['farah', 'my'],
    outKg(inG - lossG),
    T.at(d, 16),
    T.at(d - 2, 11, 30),
  );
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
 * Manufacturer Y's lab history (v1.3 density, screens 15–16): 11 samples on the three history
 * powders, spread over every stage — not sent (with and without an order), new at Shree Labs, in
 * progress, submitted for signing, returned, and signed (one non-conforming). Deterministic.
 *
 * Days ago per step (sampled = taken, ordered and sent that morning). Finished work is older,
 * open work recent; every signed order took 1–4 days from request to signature. The powders reach
 * Manufacturer Y 22–20 days ago, before the first sample (18 days ago).
 */
const LAB_PLAN = [
  { stage: 'TAKEN', sampled: 2 },
  { stage: 'REQUESTED', sampled: 1 },
  { stage: 'SENT', sampled: 2 },
  { stage: 'SENT', sampled: 1 },
  { stage: 'ACCEPTED', sampled: 4, accepted: 3 },
  { stage: 'ACCEPTED', sampled: 3, accepted: 2 },
  { stage: 'SUBMITTED', sampled: 5, accepted: 4, submitted: 2 },
  { stage: 'RETURNED', sampled: 8, accepted: 7, submitted: 5, decided: 4 },
  { stage: 'SIGNED', sampled: 18, accepted: 17, submitted: 16, decided: 15 },
  { stage: 'SIGNED', sampled: 13, accepted: 13, submitted: 13, decided: 12 },
  { stage: 'SIGNED_FAIL', sampled: 9, accepted: 8, submitted: 7, decided: 6 },
] as const satisfies readonly {
  stage: string;
  sampled: number;
  accepted?: number;
  submitted?: number;
  decided?: number;
}[];

async function labHistory(
  w: World,
  powders: readonly { lotId: string; material: MaterialKey | undefined }[],
  T: Timeline,
) {
  const farah = as('farah', 'my');
  const ravi = as('ravi', 'shree');
  const iyer = as('iyer', 'shree');
  const day = (d: number | undefined, h: number, m = 0) => T.at(d ?? 1, h, m);
  await pool(
    LAB_PLAN.map((plan, i) => async () => {
      const { stage } = plan;
      const p = powders[i % powders.length];
      const specVersionId = p?.material ? w.specs.historyY[p.material] : undefined;
      if (!p || !specVersionId) return;
      const taken = T.at(plan.sampled, 9, 15 + (i % 4) * 10);
      const s = await run(
        'sample.create',
        {
          lotId: p.lotId,
          qtyKg: i % 2 ? '0.25' : '0.4',
          sealId: `SEAL-H${String(i + 1).padStart(2, '0')}`,
        },
        farah,
        taken,
      );
      if (stage === 'TAKEN') return;
      const order = await run<{ id: string; spec: { parameters: { id: string; code: string }[] } }>(
        'testOrder.request',
        { sampleId: s.id, labOrgId: ORGS.shree.id, specVersionId },
        farah,
        plus(taken, 10),
      );
      if (stage === 'REQUESTED') return;
      await run('sample.send', { sampleId: s.id, testOrderId: order.id }, farah, plus(taken, 20));
      if (stage === 'SENT') return;
      const a = 'accepted' in plan ? plan.accepted : undefined;
      await run('testOrder.accept', { testOrderId: order.id }, ravi, day(a, 10, 5 * i));
      if (stage === 'ACCEPTED') return;
      const sub = 'submitted' in plan ? plan.submitted : undefined;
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
        day(sub, 14, 20),
      );
      const coa = await run(
        'evidence.upload',
        { linkedType: 'TEST_ORDER', linkedId: order.id, fileName: 'CoA-demo.pdf', bytes: COA() },
        ravi,
        day(sub, 14, 55),
      );
      const submitted = await run<{ id: string; rowVersion: number }>(
        'resultSet.submit',
        { resultSetId: draft.id, expectedRowVersion: draft.rowVersion, coaEvidenceId: coa.id },
        ravi,
        day(sub, 15),
      );
      if (stage === 'SUBMITTED') return;
      const dec = 'decided' in plan ? plan.decided : undefined;
      if (stage === 'RETURNED') {
        await run(
          'resultSet.return',
          { resultSetId: submitted.id, reason: 'TAMC method missing the dilution factor' },
          iyer,
          day(dec, 11, 40),
        );
        return;
      }
      await run(
        'resultSet.sign',
        { resultSetId: submitted.id, expectedRowVersion: submitted.rowVersion },
        iyer,
        day(dec, 17, 10),
      );
    }),
    6,
  );
}

const checkpoint = (c: Checkpoint, at: Date) =>
  run('sandbox.storyCheckpoint', { checkpoint: c }, as('joseph', 'agg'), at);

/** The base world before the story: the healthy chain and the history. */
export async function baseStory(w: World, T: Timeline): Promise<void> {
  // Independent lots (codes are not part of the story's fixed set): run side by side.
  await Promise.all([shatavariChain(w, T), history(w, T)]);
}

/**
 * The nine story steps (screen 02), 9 days ago to yesterday. Each step also does the "courier"
 * work its stop needs. `upTo` = how many steps to play (0 → state S0, 9 → FULL). Checkpoint S(k) is
 * stamped just before step k+1 (S0 = the morning the story starts; S9 = after the last step).
 */
export async function playStory(w: World, upTo: number, T: Timeline): Promise<void> {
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
  /** When each step starts (checkpoint S(k) is stamped one minute before step k+1). */
  const starts = [
    T.at(9, 9, 40),
    T.at(9, 11, 15),
    T.at(6, 11),
    T.at(5, 10),
    T.at(4, 11),
    T.at(4, 15),
    T.at(1, 10, 30),
    T.at(1, 14),
    T.at(1, 16),
  ];
  const lab: LabTimes = {
    sampled: T.at(4, 15),
    accepted: T.at(3, 9, 30),
    submitted: T.at(2, 16, 15),
    signed: T.at(1, 10, 30),
  };
  const steps: (() => Promise<void>)[] = [
    // 1 · Asha records the harvest (picked the day before).
    async () => {
      ctx.colA = await declare(
        'colA',
        w,
        'ashwagandha',
        '120',
        T.day(10),
        'colA',
        T.at(9, 9, 40),
        'COL-A-01',
      );
    },
    // 2 · The other two bags arrive; all three ship to the mill; Sunil merges AGG-01 (300 kg).
    async () => {
      const b = await declare(
        'colB',
        w,
        'ashwagandha',
        '100',
        T.day(10),
        'colB',
        T.at(9, 11, 15),
        'COL-B-01',
      );
      const c = await declare(
        'colC',
        w,
        'ashwagandha',
        '80',
        T.day(10),
        'colC',
        T.at(9, 12, 30),
        'COL-C-01',
      );
      const a = ctx.colA as Lot;
      await ship(a.id, ['asha', 'colA'], ['sunil', 'agg'], '120', T.at(8, 9), T.at(7, 10));
      await ship(b.id, ['asha', 'colB'], ['sunil', 'agg'], '100', T.at(8, 9, 10), T.at(7, 10, 20));
      await ship(c.id, ['asha', 'colC'], ['sunil', 'agg'], '80', T.at(8, 9, 20), T.at(7, 10, 40));
      ctx.agg = (
        await run<OpOut>(
          'operation.merge',
          { lotIds: [a.id, b.id, c.id] },
          as('sunil', 'agg'),
          T.at(7, 14),
          { LOT: ['AGG-01'] },
        )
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
          T.at(6, 11),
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
        T.at(5, 10),
        { LOT: ['PWD-01A', 'PWD-01B'] },
      );
      ctx.a = out.outputs[0]?.lotId ?? '';
      ctx.b = out.outputs[1]?.lotId ?? '';
      ctx.ta = (
        await run(
          'transfer.dispatch',
          { lotId: ctx.a, toOrgId: ORGS.mx.id, carrierRef: 'MH-15 HP 2026' },
          as('sunil', 'agg'),
          T.at(5, 15),
        )
      ).id;
      ctx.tb = (
        await run(
          'transfer.dispatch',
          { lotId: ctx.b, toOrgId: ORGS.my.id, carrierRef: 'GJ-01 HP 2026' },
          as('sunil', 'agg'),
          T.at(5, 15, 20),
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
        T.at(4, 11),
      );
      await run(
        'transfer.receive',
        { transferId: ctx.tb, receivedKg: '100' },
        as('farah', 'my'),
        T.at(4, 12),
      );
    },
    // 6 · Sample 0.5 kg → TO-2026-000041 at Shree; Ravi enters and submits (lead 14.2 ppm).
    async () => {
      const r = await labResults(
        lab,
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
      ctx.order = r.orderId;
      ctx.submitted = r.submitted;
    },
    // 7 · Dr Iyer signs (3 days after the request).
    async () => {
      await run(
        'resultSet.sign',
        { resultSetId: ctx.submitted.id, expectedRowVersion: ctx.submitted.rowVersion },
        as('iyer', 'shree'),
        lab.signed,
      );
    },
    // 8 · Meera decides 150 reject + 29.5 quarantine, then raises the investigation.
    async () => {
      const review = await run<{ id: string; rowVersion: number }>(
        'qa.openReview',
        { lotId: ctx.a, specVersionId: w.specs.ashwaX },
        as('meera', 'mx'),
        T.at(1, 14),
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
        T.at(1, 14, 45),
        { LOT: ['PWD-01A-R', 'PWD-01A-Q'] },
      );
      await run(
        'investigation.raise',
        { rootLotId: ctx.a, reason: 'Lead 14.2 ppm in PWD-01A; checking related lots' },
        as('meera', 'mx'),
        T.at(1, 15, 30),
      );
    },
    // 9 · Farah reviews the flag on PWD-01B: a read, nothing to replay.
    async () => {},
  ];
  const n = Math.min(upTo, 9);
  for (let i = 0; i < n; i++) {
    await checkpoint(`S${String(i)}` as Checkpoint, plus(starts[i] ?? T.at(1, 16), -1));
    await steps[i]?.();
  }
  await checkpoint(`S${String(n)}` as Checkpoint, plus(starts[n] ?? T.at(1, 16), -1));
}
