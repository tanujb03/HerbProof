// Samples and test orders (P40; SDD §9.2, §10 TestOrder, §4.4).
import { beforeAll, describe, expect, it } from 'vitest';

import '../src/modules/index.js';
import { runCommand, runQuery } from '../src/core/command/runner.js';
import { prisma } from '../src/db/prisma.js';

import {
  codeOf,
  ctxOf,
  lot,
  material,
  newOrg,
  partner,
  specVersion,
  type Actor,
} from './helpers/world.js';

import type { SampleDTO, TestOrderDTO } from '@herbproof/shared';

let mat: string;
beforeAll(async () => {
  mat = await material();
});

async function world() {
  const proc = await newOrg('Processor');
  const lab = await newOrg('Lab', ['LAB']);
  await partner(proc, lab);
  const spec = await specVersion(proc, mat);
  const l = await lot(proc, mat, 180_000n);
  return { proc, lab, spec, lot: l };
}

const takeSample = async (a: Actor, lotId: string, qtyKg = '0.5') =>
  (await runCommand('sample.create', { lotId, qtyKg, sealId: 'SEAL-001' }, ctxOf(a)))
    .data as SampleDTO;

const request = async (a: Actor, sampleId: string, labOrgId: string, specVersionId: string) =>
  (await runCommand('testOrder.request', { sampleId, labOrgId, specVersionId }, ctxOf(a)))
    .data as TestOrderDTO;

describe('sample.create', () => {
  it('takes grams out of the lot through a SAMPLE operation that balances (samples counted)', async () => {
    const w = await world();
    const s = await takeSample(w.proc, w.lot.id);
    expect(s).toMatchObject({ status: 'CREATED', qtyKg: '0.500', sealId: 'SEAL-001' });
    expect(s.code).toMatch(/^SMP-\d{4}-\d{6}$/);
    expect(await prisma.lot.findUniqueOrThrow({ where: { id: w.lot.id } })).toMatchObject({
      qtyG: 179_500n,
      status: 'ACTIVE',
    });
    const op = await prisma.operation.findUniqueOrThrow({
      where: { id: s.operationId ?? '' },
      include: { inputs: true, outputs: true, losses: true },
    });
    expect(op).toMatchObject({ type: 'SAMPLE', orgId: w.proc.orgId });
    expect(op.inputs).toEqual([expect.objectContaining({ lotId: w.lot.id, qtyG: 500n })]);
    expect(op.outputs).toHaveLength(0);
    expect(op.losses).toHaveLength(0);
  });

  it('sample > lot qty → E_QTY_EXCEEDS_AVAILABLE; zero → validation; unusable lot → R6', async () => {
    const w = await world();
    expect(
      await codeOf(
        runCommand('sample.create', { lotId: w.lot.id, qtyKg: '180.001' }, ctxOf(w.proc)),
      ),
    ).toBe('E_QTY_EXCEEDS_AVAILABLE');
    expect(
      await codeOf(runCommand('sample.create', { lotId: w.lot.id, qtyKg: '0' }, ctxOf(w.proc))),
    ).not.toBe('OK');
    const q = await lot(w.proc, mat, 1_000n, { status: 'QUARANTINED' });
    expect(
      await codeOf(runCommand('sample.create', { lotId: q.id, qtyKg: '0.1' }, ctxOf(w.proc))),
    ).toBe('E_LOT_NOT_USABLE');
    expect((await prisma.lot.findUniqueOrThrow({ where: { id: w.lot.id } })).qtyG).toBe(180_000n);
  });

  it('sampling the whole lot depletes it; a COLLECTOR may not sample', async () => {
    const w = await world();
    const small = await lot(w.proc, mat, 500n);
    await takeSample(w.proc, small.id, '0.5');
    expect(await prisma.lot.findUniqueOrThrow({ where: { id: small.id } })).toMatchObject({
      qtyG: 0n,
      status: 'DEPLETED',
    });
    expect(
      await codeOf(
        runCommand(
          'sample.create',
          { lotId: w.lot.id, qtyKg: '0.1' },
          ctxOf(w.proc, ['COLLECTOR']),
        ),
      ),
    ).toBe('E_FORBIDDEN');
  });
});

describe('testOrder.request', () => {
  it('pins the APPROVED spec version, codes TO-…, notifies the lab', async () => {
    const w = await world();
    const s = await takeSample(w.proc, w.lot.id);
    const t = await request(w.proc, s.id, w.lab.orgId, w.spec.versionId);
    expect(t).toMatchObject({
      status: 'REQUESTED',
      side: 'REQUESTER',
      spec: { id: w.spec.versionId, version: 1 },
    });
    expect(t.code).toMatch(/^TO-\d{4}-\d{6}$/);
    expect(t.spec.parameters.map((p) => p.code)).toEqual(['LOD', 'WITHANOLIDES', 'PB']);
    expect(
      await prisma.notification.count({
        where: { orgId: w.lab.orgId, type: 'TEST_ORDER_REQUESTED', entityId: t.id },
      }),
    ).toBe(1);
  });

  it('an unapproved (DRAFT or RETIRED) spec version → E_SPEC_NOT_APPROVED', async () => {
    const w = await world();
    const s = await takeSample(w.proc, w.lot.id);
    for (const status of ['DRAFT', 'RETIRED'] as const) {
      const v = await specVersion(w.proc, mat, { status });
      expect(
        await codeOf(
          runCommand(
            'testOrder.request',
            { sampleId: s.id, labOrgId: w.lab.orgId, specVersionId: v.versionId },
            ctxOf(w.proc),
          ),
        ),
      ).toBe('E_SPEC_NOT_APPROVED');
    }
  });

  it('a non-partner lab → E_PARTNER_REQUIRED; a non-lab org → validation; another org’s spec → not found', async () => {
    const w = await world();
    const s = await takeSample(w.proc, w.lot.id);
    const stranger = await newOrg('Other lab', ['LAB']);
    expect(
      await codeOf(
        runCommand(
          'testOrder.request',
          { sampleId: s.id, labOrgId: stranger.orgId, specVersionId: w.spec.versionId },
          ctxOf(w.proc),
        ),
      ),
    ).toBe('E_PARTNER_REQUIRED');
    const notLab = await newOrg('Trader');
    await partner(w.proc, notLab);
    expect(
      await codeOf(
        runCommand(
          'testOrder.request',
          { sampleId: s.id, labOrgId: notLab.orgId, specVersionId: w.spec.versionId },
          ctxOf(w.proc),
        ),
      ),
    ).toBe('E_VALIDATION');
    const foreignSpec = await specVersion(stranger, mat);
    expect(
      await codeOf(
        runCommand(
          'testOrder.request',
          { sampleId: s.id, labOrgId: w.lab.orgId, specVersionId: foreignSpec.versionId },
          ctxOf(w.proc),
        ),
      ),
    ).toBe('E_NOT_FOUND');
  });

  it('a spec for another form is refused; an in-house lab needs no partner link', async () => {
    const w = await world();
    const s = await takeSample(w.proc, w.lot.id);
    const powder = await specVersion(w.proc, mat, { form: 'POWDER' });
    expect(
      await codeOf(
        runCommand(
          'testOrder.request',
          { sampleId: s.id, labOrgId: w.lab.orgId, specVersionId: powder.versionId },
          ctxOf(w.proc),
        ),
      ),
    ).toBe('E_VALIDATION');
    const inHouse = await newOrg('Integrated', ['PROCESSOR', 'LAB']);
    const v = await specVersion(inHouse, mat);
    const l = await lot(inHouse, mat);
    const s2 = await takeSample(inHouse, l.id);
    expect((await request(inHouse, s2.id, inHouse.orgId, v.versionId)).status).toBe('REQUESTED');
  });
});

describe('lab decisions', () => {
  it('accept by the lab → ACCEPTED, sample RECEIVED, requester notified; a second decision → conflict', async () => {
    const w = await world();
    const s = await takeSample(w.proc, w.lot.id);
    const t = await request(w.proc, s.id, w.lab.orgId, w.spec.versionId);
    await runCommand('sample.send', { sampleId: s.id, testOrderId: t.id }, ctxOf(w.proc));
    const out = (
      await runCommand('testOrder.accept', { testOrderId: t.id }, ctxOf(w.lab, ['LAB_TECH']))
    ).data as TestOrderDTO;
    expect(out).toMatchObject({ status: 'ACCEPTED', side: 'LAB', sample: { status: 'RECEIVED' } });
    expect(
      await prisma.notification.count({
        where: { orgId: w.proc.orgId, type: 'TEST_ORDER_ACCEPTED' },
      }),
    ).toBe(1);
    expect(
      await codeOf(
        runCommand(
          'testOrder.reject',
          { testOrderId: t.id, reason: 'changed my mind now' },
          ctxOf(w.lab),
        ),
      ),
    ).toBe('E_CONFLICT_VERSION');
  });

  it('accept by a non-lab org → 403 (requester) / 404 (stranger); wrong role → 403', async () => {
    const w = await world();
    const s = await takeSample(w.proc, w.lot.id);
    const t = await request(w.proc, s.id, w.lab.orgId, w.spec.versionId);
    expect(await codeOf(runCommand('testOrder.accept', { testOrderId: t.id }, ctxOf(w.proc)))).toBe(
      'E_FORBIDDEN',
    );
    expect(
      await codeOf(
        runCommand('testOrder.accept', { testOrderId: t.id }, ctxOf(await newOrg('X', ['LAB']))),
      ),
    ).toBe('E_NOT_FOUND');
    expect(
      await codeOf(
        runCommand('testOrder.accept', { testOrderId: t.id }, ctxOf(w.lab, ['QA_MANAGER'])),
      ),
    ).toBe('E_FORBIDDEN');
  });

  it('reject needs a reason of ≥ 10 characters; the sample is marked REJECTED', async () => {
    const w = await world();
    const s = await takeSample(w.proc, w.lot.id);
    const t = await request(w.proc, s.id, w.lab.orgId, w.spec.versionId);
    expect(
      await codeOf(
        runCommand('testOrder.reject', { testOrderId: t.id, reason: 'too short' }, ctxOf(w.lab)),
      ),
    ).not.toBe('OK');
    const out = (
      await runCommand(
        'testOrder.reject',
        { testOrderId: t.id, reason: 'Seal broken on arrival' },
        ctxOf(w.lab),
      )
    ).data as TestOrderDTO;
    expect(out).toMatchObject({
      status: 'REJECTED',
      rejectReason: 'Seal broken on arrival',
      sample: { status: 'REJECTED' },
    });
  });
});

describe('sample.send and retest', () => {
  it('send marks the sample SENT once, only for one of its own orders', async () => {
    const w = await world();
    const s = await takeSample(w.proc, w.lot.id);
    const other = await takeSample(w.proc, w.lot.id);
    const t = await request(w.proc, other.id, w.lab.orgId, w.spec.versionId);
    expect(
      await codeOf(runCommand('sample.send', { sampleId: s.id, testOrderId: t.id }, ctxOf(w.proc))),
    ).toBe('E_NOT_FOUND');
    const t2 = await request(w.proc, s.id, w.lab.orgId, w.spec.versionId);
    expect(
      (
        (await runCommand('sample.send', { sampleId: s.id, testOrderId: t2.id }, ctxOf(w.proc)))
          .data as SampleDTO
      ).status,
    ).toBe('SENT');
    expect(
      await codeOf(
        runCommand('sample.send', { sampleId: s.id, testOrderId: t2.id }, ctxOf(w.proc)),
      ),
    ).toBe('E_CONFLICT_VERSION');
  });

  it('retest creates a child order on the same sample, lab and pinned version; only from SIGNED', async () => {
    const w = await world();
    const s = await takeSample(w.proc, w.lot.id);
    const t = await request(w.proc, s.id, w.lab.orgId, w.spec.versionId);
    expect(
      await codeOf(
        runCommand(
          'testOrder.retest',
          { parentId: t.id, reason: 'Lead result looks off' },
          ctxOf(w.proc),
        ),
      ),
    ).toBe('E_VALIDATION');
    await prisma.testOrder.update({ where: { id: t.id }, data: { status: 'SIGNED' } });
    const child = (
      await runCommand(
        'testOrder.retest',
        { parentId: t.id, reason: 'Lead result looks off' },
        ctxOf(w.proc),
      )
    ).data as TestOrderDTO;
    expect(child).toMatchObject({
      status: 'REQUESTED',
      parentTestOrderId: t.id,
      retestReason: 'Lead result looks off',
      sample: { id: s.id },
      spec: { id: w.spec.versionId },
    });
    expect(
      await codeOf(
        runCommand(
          'testOrder.retest',
          { parentId: t.id, reason: 'Lead result looks off' },
          ctxOf(w.lab),
        ),
      ),
    ).toBe('E_FORBIDDEN');
  });
});

describe('queries and lab visibility (SDD §4.4)', () => {
  it('tabs; the lab sees code/material/form and the pinned spec, nothing else of the requester', async () => {
    const w = await world();
    await prisma.lot.update({
      where: { id: w.lot.id },
      data: { collectorNames: ['Private Collector'], notes: 'requester-only note' },
    });
    const s = await takeSample(w.proc, w.lot.id);
    const t = await request(w.proc, s.id, w.lab.orgId, w.spec.versionId);
    const tab = async (a: Actor, side: 'LAB' | 'REQUESTER', name: string) =>
      (
        (await runQuery('testOrder.list', { side, tab: name }, ctxOf(a))).data as {
          items: TestOrderDTO[];
        }
      ).items.map((x) => x.id);
    expect(await tab(w.lab, 'LAB', 'new')).toEqual([t.id]);
    expect(await tab(w.proc, 'REQUESTER', 'new')).toEqual([t.id]);
    expect(await tab(w.proc, 'LAB', 'new')).toEqual([]);
    await runCommand('testOrder.accept', { testOrderId: t.id }, ctxOf(w.lab));
    expect(await tab(w.lab, 'LAB', 'in_progress')).toEqual([t.id]);
    expect(await tab(w.lab, 'LAB', 'new')).toEqual([]);

    const got = (await runQuery('testOrder.get', { code: t.code }, ctxOf(w.lab)))
      .data as TestOrderDTO;
    const text = JSON.stringify(got);
    expect(Object.keys(got.lot).sort()).toEqual([
      'botanicalName',
      'code',
      'commonName',
      'form',
      'id',
      'plantPart',
    ]);
    expect(got.lot).toMatchObject({
      id: w.lot.id,
      code: w.lot.code,
      plantPart: 'ROOT',
      form: 'DRIED_WHOLE',
    });
    expect(text).not.toMatch(/Private Collector|requester-only note/);
    expect(text).not.toContain(w.proc.userId); // no approver / requester user ids
    expect(await codeOf(runQuery('lot.get', { lotId: w.lot.id }, ctxOf(w.lab)))).toBe(
      'E_NOT_FOUND',
    );
    expect(
      await codeOf(runQuery('testOrder.get', { code: t.code }, ctxOf(await newOrg('Z')))),
    ).toBe('E_NOT_FOUND');

    const samples = (
      (await runQuery('sample.list', { lotId: w.lot.id }, ctxOf(w.proc))).data as {
        items: SampleDTO[];
      }
    ).items;
    expect(samples.map((x) => x.id)).toEqual([s.id]);
    expect(
      ((await runQuery('sample.list', {}, ctxOf(w.lab))).data as { items: unknown[] }).items,
    ).toHaveLength(0);
  });
});

describe('summaries and sample stages (screens 15–16)', () => {
  it('sample.list carries the newest order + stage; sample.summary counts stages and month grams', async () => {
    const w = await world();
    const s1 = await takeSample(w.proc, w.lot.id, '0.5');
    const s2 = await takeSample(w.proc, w.lot.id, '0.25');
    const t = await request(w.proc, s1.id, w.lab.orgId, w.spec.versionId);
    expect(t.requestedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    await runCommand('sample.send', { sampleId: s1.id, testOrderId: t.id }, ctxOf(w.proc));
    await runCommand('testOrder.accept', { testOrderId: t.id }, ctxOf(w.lab, ['LAB_TECH']));

    const list = (await runQuery('sample.list', {}, ctxOf(w.proc))).data as { items: SampleDTO[] };
    const byId = new Map(list.items.map((x) => [x.id, x]));
    expect(byId.get(s1.id)).toMatchObject({
      stage: 'AT_LAB',
      testOrder: { id: t.id, code: t.code, status: 'ACCEPTED' },
    });
    expect(byId.get(s2.id)).toMatchObject({ stage: 'NOT_SENT', testOrder: null });

    const sum = (await runQuery('sample.summary', {}, ctxOf(w.proc))).data;
    expect(sum).toEqual({ notSent: 1, atLab: 1, returned: 0, signed: 0, monthG: '750' });
    // The lab took no samples of its own.
    expect((await runQuery('sample.summary', {}, ctxOf(w.lab))).data).toMatchObject({
      notSent: 0,
      atLab: 0,
      monthG: '0',
    });
  });

  it('testOrder.summary counts tabs per side; strangers see zeros', async () => {
    const w = await world();
    const a = await request(
      w.proc,
      (await takeSample(w.proc, w.lot.id)).id,
      w.lab.orgId,
      w.spec.versionId,
    );
    await request(w.proc, (await takeSample(w.proc, w.lot.id)).id, w.lab.orgId, w.spec.versionId);
    await runCommand('testOrder.accept', { testOrderId: a.id }, ctxOf(w.lab, ['LAB_TECH']));
    const lab = (await runQuery('testOrder.summary', { side: 'LAB' }, ctxOf(w.lab))).data;
    expect(lab).toMatchObject({
      tabs: { all: 2, new: 1, in_progress: 1, returned: 0, signed: 0 },
      signedThisWeek: 0,
      medianTurnaroundH: null,
    });
    const req = (await runQuery('testOrder.summary', { side: 'REQUESTER' }, ctxOf(w.proc))).data;
    expect(req).toMatchObject({ tabs: { all: 2, new: 1 } });
    const other = await newOrg('Other');
    expect((await runQuery('testOrder.summary', { side: 'LAB' }, ctxOf(other))).data).toMatchObject(
      { tabs: { all: 0 } },
    );
  });
});
