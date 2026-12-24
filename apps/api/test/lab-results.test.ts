// Result sets, segregation of duties, amendments (P41; SDD §10 ResultSet, §13.4, R3, R4, R11).
import { beforeAll, describe, expect, it } from 'vitest';

import '../src/modules/index.js';
import { runCommand, runQuery } from '../src/core/command/runner.js';
import { prisma } from '../src/db/prisma.js';

import {
  codeOf,
  colleague,
  ctxOf,
  lot,
  material,
  newOrg,
  partner,
  specVersion,
  type Actor,
} from './helpers/world.js';

import type { ResultSetDTO, SampleDTO, TestOrderDTO } from '@herbproof/shared';

let mat: string;
beforeAll(async () => {
  mat = await material();
});

const PDF = () => new Uint8Array(Buffer.from('%PDF-1.7\n% certificate of analysis\n'));

interface Lab {
  proc: Actor;
  lab: Actor;
  tech: Actor;
  signer: Actor;
  order: TestOrderDTO;
  params: Record<string, string>;
}

async function acceptedOrder(): Promise<Lab> {
  const proc = await newOrg('Processor');
  const lab = await newOrg('Lab', ['LAB']);
  await partner(proc, lab);
  const tech = await colleague(lab, ['LAB_TECH']);
  const signer = await colleague(lab, ['LAB_SIGNATORY']);
  const spec = await specVersion(proc, mat);
  const l = await lot(proc, mat);
  const s = (await runCommand('sample.create', { lotId: l.id, qtyKg: '0.5' }, ctxOf(proc)))
    .data as SampleDTO;
  const t = (
    await runCommand(
      'testOrder.request',
      { sampleId: s.id, labOrgId: lab.orgId, specVersionId: spec.versionId },
      ctxOf(proc),
    )
  ).data as TestOrderDTO;
  await runCommand('testOrder.accept', { testOrderId: t.id }, ctxOf(tech, ['LAB_TECH']));
  const params = Object.fromEntries(t.spec.parameters.map((p) => [p.code, p.id]));
  return { proc, lab, tech, signer, order: t, params };
}

const asTech = (w: Lab) => ctxOf(w.tech, ['LAB_TECH']);
const asSigner = (w: Lab) => ctxOf(w.signer, ['LAB_SIGNATORY']);

function results(w: Lab, pb = '4.2') {
  return [
    { parameterId: w.params.LOD ?? '', valueNum: '7.5', unit: '%', method: 'Gravimetric' },
    { parameterId: w.params.WITHANOLIDES ?? '', valueNum: '0.42', unit: '%', method: 'HPLC' },
    { parameterId: w.params.PB ?? '', valueNum: pb, unit: 'ppm', method: 'ICP-MS', loq: '0.2' },
  ];
}

async function save(w: Lab, rowVersion?: number, pb?: string) {
  return (
    await runCommand(
      'resultSet.saveDraft',
      { testOrderId: w.order.id, expectedRowVersion: rowVersion, results: results(w, pb) },
      asTech(w),
    )
  ).data as ResultSetDTO;
}

async function coa(w: Lab) {
  return (
    (
      await runCommand(
        'evidence.upload',
        { linkedType: 'TEST_ORDER', linkedId: w.order.id, fileName: 'coa.pdf', bytes: PDF() },
        asTech(w),
      )
    ).data as { id: string }
  ).id;
}

async function submit(w: Lab, rs: ResultSetDTO) {
  return (
    await runCommand(
      'resultSet.submit',
      { resultSetId: rs.id, expectedRowVersion: rs.rowVersion, coaEvidenceId: await coa(w) },
      asTech(w),
    )
  ).data as ResultSetDTO;
}

const orderStatus = async (w: Lab) =>
  (await prisma.testOrder.findUniqueOrThrow({ where: { id: w.order.id } })).status;

describe('drafts and submission', () => {
  it('first save creates v1 DRAFT and moves the order to IN_PROGRESS; saves replace the list', async () => {
    const w = await acceptedOrder();
    const v1 = await save(w);
    expect(v1).toMatchObject({ version: 1, status: 'DRAFT', rowVersion: 1 });
    expect(v1.results.map((r) => [r.code, r.valueNum])).toEqual([
      ['LOD', '7.5'],
      ['WITHANOLIDES', '0.42'],
      ['PB', '4.2'],
    ]);
    expect(await orderStatus(w)).toBe('IN_PROGRESS');
    const again = await save(w, 1, '5');
    expect(again).toMatchObject({ id: v1.id, rowVersion: 2 });
    expect(again.results.find((r) => r.code === 'PB')?.valueNum).toBe('5');
    // A stale editor is refused.
    expect(
      await codeOf(
        runCommand(
          'resultSet.saveDraft',
          { testOrderId: w.order.id, expectedRowVersion: 1, results: [] },
          asTech(w),
        ),
      ),
    ).toBe('E_CONFLICT_VERSION');
  });

  it('refuses parameters outside the pinned version, before acceptance, and from the requester', async () => {
    const w = await acceptedOrder();
    const other = await specVersion(w.proc, mat);
    const foreignParam = (
      await prisma.specParameter.findFirstOrThrow({ where: { specVersionId: other.versionId } })
    ).id;
    expect(
      await codeOf(
        runCommand(
          'resultSet.saveDraft',
          {
            testOrderId: w.order.id,
            results: [{ parameterId: foreignParam, valueNum: '1', unit: '%', method: 'M' }],
          },
          asTech(w),
        ),
      ),
    ).toBe('E_VALIDATION');
    expect(
      await codeOf(
        runCommand(
          'resultSet.saveDraft',
          { testOrderId: w.order.id, results: results(w) },
          ctxOf(w.proc),
        ),
      ),
    ).toBe('E_FORBIDDEN');
  });

  it('not tested needs a remark and no value', async () => {
    const w = await acceptedOrder();
    const bad = [
      { parameterId: w.params.PB ?? '', notTested: true, unit: 'ppm', method: 'ICP-MS' },
    ];
    expect(
      await codeOf(
        runCommand('resultSet.saveDraft', { testOrderId: w.order.id, results: bad }, asTech(w)),
      ),
    ).not.toBe('OK');
    const ok = [
      {
        parameterId: w.params.PB ?? '',
        notTested: true,
        remark: 'Instrument down',
        unit: 'ppm',
        method: 'ICP-MS',
      },
    ];
    const rs = (
      await runCommand('resultSet.saveDraft', { testOrderId: w.order.id, results: ok }, asTech(w))
    ).data as ResultSetDTO;
    expect(rs.results[0]).toMatchObject({
      notTested: true,
      valueNum: null,
      remark: 'Instrument down',
    });
  });

  it('submit needs a CoA uploaded to this order; sets submitted_by; order → SUBMITTED', async () => {
    const w = await acceptedOrder();
    const v1 = await save(w);
    const strangerFile = await (async () => {
      const o = await acceptedOrder();
      return coa(o);
    })();
    expect(
      await codeOf(
        runCommand(
          'resultSet.submit',
          { resultSetId: v1.id, expectedRowVersion: v1.rowVersion, coaEvidenceId: strangerFile },
          asTech(w),
        ),
      ),
    ).toBe('E_VALIDATION');
    const sub = await submit(w, v1);
    expect(sub).toMatchObject({ status: 'SUBMITTED', lab: { submittedBy: w.tech.userId } });
    expect(sub.coaEvidenceId).not.toBeNull();
    expect(await orderStatus(w)).toBe('SUBMITTED');
    // Submitted results can't be edited.
    expect(
      await codeOf(
        runCommand(
          'resultSet.saveDraft',
          { testOrderId: w.order.id, expectedRowVersion: sub.rowVersion, results: [] },
          asTech(w),
        ),
      ),
    ).toBe('E_CONFLICT_VERSION');
  });

  it('return: SUBMITTED → RETURNED (order IN_PROGRESS) → editable as DRAFT, same version', async () => {
    const w = await acceptedOrder();
    const sub = await submit(w, await save(w));
    const ret = (
      await runCommand(
        'resultSet.return',
        { resultSetId: sub.id, reason: 'Lead value needs a recheck' },
        asSigner(w),
      )
    ).data as ResultSetDTO;
    expect(ret).toMatchObject({
      status: 'RETURNED',
      lab: { returnReason: 'Lead value needs a recheck' },
    });
    expect(await orderStatus(w)).toBe('IN_PROGRESS');
    expect(
      await prisma.notification.count({
        where: { userId: w.tech.userId, type: 'RESULT_SET_RETURNED' },
      }),
    ).toBe(1);
    const edited = await save(w, ret.rowVersion, '3.9');
    expect(edited).toMatchObject({ id: sub.id, version: 1, status: 'DRAFT' });
  });
});

describe('signing (R4, R11, R3)', () => {
  it('R4: the submitter cannot sign, even holding LAB_SIGNATORY too', async () => {
    const w = await acceptedOrder();
    const both = await colleague(w.lab, ['LAB_TECH', 'LAB_SIGNATORY']);
    const v1 = (
      await runCommand(
        'resultSet.saveDraft',
        { testOrderId: w.order.id, results: results(w) },
        ctxOf(both, ['LAB_TECH', 'LAB_SIGNATORY']),
      )
    ).data as ResultSetDTO;
    const file = (
      await runCommand(
        'evidence.upload',
        { linkedType: 'TEST_ORDER', linkedId: w.order.id, fileName: 'c.pdf', bytes: PDF() },
        ctxOf(both),
      )
    ).data as { id: string };
    const sub = (
      await runCommand(
        'resultSet.submit',
        { resultSetId: v1.id, expectedRowVersion: v1.rowVersion, coaEvidenceId: file.id },
        ctxOf(both, ['LAB_TECH', 'LAB_SIGNATORY']),
      )
    ).data as ResultSetDTO;
    expect(
      await codeOf(
        runCommand(
          'resultSet.sign',
          { resultSetId: sub.id, expectedRowVersion: sub.rowVersion },
          ctxOf(both, ['LAB_TECH', 'LAB_SIGNATORY']),
        ),
      ),
    ).toBe('E_SOD_SIGNER_IS_SUBMITTER');
    expect((await prisma.resultSet.findUniqueOrThrow({ where: { id: sub.id } })).status).toBe(
      'SUBMITTED',
    );
    // Another signatory may.
    const signed = (
      await runCommand(
        'resultSet.sign',
        { resultSetId: sub.id, expectedRowVersion: sub.rowVersion },
        asSigner(w),
      )
    ).data as ResultSetDTO;
    expect(signed).toMatchObject({ status: 'SIGNED', signedByName: 'Colleague user' });
    expect(await orderStatus(w)).toBe('SIGNED');
    expect(
      await prisma.notification.count({
        where: { orgId: w.proc.orgId, type: 'RESULT_SET_SIGNED' },
      }),
    ).toBe(1);
  });

  it('R11: the Copilot can never sign (E_RESERVED_HUMAN_ONLY); a LAB_TECH cannot sign', async () => {
    const w = await acceptedOrder();
    const sub = await submit(w, await save(w));
    expect(
      await codeOf(
        runCommand(
          'resultSet.sign',
          { resultSetId: sub.id, expectedRowVersion: sub.rowVersion },
          ctxOf(w.signer, ['LAB_SIGNATORY'], 'COPILOT'),
        ),
      ),
    ).toBe('E_RESERVED_HUMAN_ONLY');
    expect(
      await codeOf(
        runCommand(
          'resultSet.sign',
          { resultSetId: sub.id, expectedRowVersion: sub.rowVersion },
          ctxOf(w.tech, ['LAB_TECH']),
        ),
      ),
    ).toBe('E_FORBIDDEN');
    expect(
      await codeOf(
        runCommand(
          'resultSet.sign',
          { resultSetId: sub.id, expectedRowVersion: sub.rowVersion },
          ctxOf(w.proc, ['LAB_SIGNATORY']),
        ),
      ),
    ).toBe('E_FORBIDDEN');
  });

  it('R3: a SIGNED set and its results are frozen by the database itself', async () => {
    const w = await acceptedOrder();
    const sub = await submit(w, await save(w));
    const signed = (
      await runCommand(
        'resultSet.sign',
        { resultSetId: sub.id, expectedRowVersion: sub.rowVersion },
        asSigner(w),
      )
    ).data as ResultSetDTO;
    await expect(
      prisma.resultSet.update({ where: { id: signed.id }, data: { returnReason: 'tamper' } }),
    ).rejects.toThrow(/SIGNED and immutable/);
    await expect(
      prisma.result.updateMany({ where: { resultSetId: signed.id }, data: { valueNum: '0.1' } }),
    ).rejects.toThrow(/cannot be changed/);
    await expect(prisma.result.deleteMany({ where: { resultSetId: signed.id } })).rejects.toThrow(
      /cannot be changed/,
    );
    // And the command path says so plainly.
    expect(
      await codeOf(
        runCommand('resultSet.saveDraft', { testOrderId: w.order.id, results: [] }, asTech(w)),
      ),
    ).toBe('E_VALIDATION');
  });

  it('two signatories racing: exactly one signs', async () => {
    const w = await acceptedOrder();
    const sub = await submit(w, await save(w));
    const second = await colleague(w.lab, ['LAB_SIGNATORY']);
    const r = await Promise.all([
      codeOf(
        runCommand(
          'resultSet.sign',
          { resultSetId: sub.id, expectedRowVersion: sub.rowVersion },
          asSigner(w),
        ),
      ),
      codeOf(
        runCommand(
          'resultSet.sign',
          { resultSetId: sub.id, expectedRowVersion: sub.rowVersion },
          ctxOf(second, ['LAB_SIGNATORY']),
        ),
      ),
    ]);
    expect(r.sort()).toEqual(['E_CONFLICT_VERSION', 'OK']);
  });
});

describe('amendments', () => {
  it('v1 stays SIGNED until v2 is signed; then v1 → SUPERSEDED; the order stays SIGNED throughout', async () => {
    const w = await acceptedOrder();
    const sub1 = await submit(w, await save(w));
    const v1 = (
      await runCommand(
        'resultSet.sign',
        { resultSetId: sub1.id, expectedRowVersion: sub1.rowVersion },
        asSigner(w),
      )
    ).data as ResultSetDTO;

    expect(
      await codeOf(
        runCommand(
          'resultSet.startAmendment',
          { testOrderId: w.order.id, reason: 'short' },
          asSigner(w),
        ),
      ),
    ).not.toBe('OK');
    expect(
      await codeOf(
        runCommand(
          'resultSet.startAmendment',
          { testOrderId: w.order.id, reason: 'Transcription error in lead' },
          asTech(w),
        ),
      ),
    ).toBe('E_FORBIDDEN');
    const v2 = (
      await runCommand(
        'resultSet.startAmendment',
        { testOrderId: w.order.id, reason: 'Transcription error in lead' },
        asSigner(w),
      )
    ).data as ResultSetDTO;
    expect(v2).toMatchObject({
      version: 2,
      status: 'DRAFT',
      amendsResultSetId: v1.id,
      amendmentReason: 'Transcription error in lead',
    });
    expect(v2.results.map((r) => r.valueNum)).toEqual(v1.results.map((r) => r.valueNum));
    expect(
      await codeOf(
        runCommand(
          'resultSet.startAmendment',
          { testOrderId: w.order.id, reason: 'Transcription error in lead' },
          asSigner(w),
        ),
      ),
    ).toBe('E_CONFLICT_VERSION');

    // The requester still sees v1 as the signed result while v2 is in progress.
    const seen = async () =>
      (await runQuery('resultSet.get', { testOrderId: w.order.id }, ctxOf(w.proc)))
        .data as ResultSetDTO;
    expect((await seen()).id).toBe(v1.id);
    expect(
      await codeOf(
        runQuery('resultSet.get', { testOrderId: w.order.id, version: 2 }, ctxOf(w.proc)),
      ),
    ).toBe('E_NOT_FOUND');

    const edited = await save(w, v2.rowVersion, '6.1');
    const sub2 = await submit(w, edited);
    expect(await orderStatus(w)).toBe('SIGNED');
    // The submitted amendment waits in the signatory's queue (tab "submitted"), and is counted.
    const queue = (await runQuery('testOrder.list', { side: 'LAB', tab: 'submitted' }, asSigner(w)))
      .data as { items: { id: string }[] };
    expect(queue.items.map((o) => o.id)).toContain(w.order.id);
    expect(
      (
        (await runQuery('testOrder.summary', { side: 'LAB' }, asSigner(w))).data as {
          tabs: { submitted: number };
        }
      ).tabs.submitted,
    ).toBe(1);
    expect((await prisma.resultSet.findUniqueOrThrow({ where: { id: v1.id } })).status).toBe(
      'SIGNED',
    );
    await runCommand(
      'resultSet.sign',
      { resultSetId: sub2.id, expectedRowVersion: sub2.rowVersion },
      asSigner(w),
    );

    expect((await prisma.resultSet.findUniqueOrThrow({ where: { id: v1.id } })).status).toBe(
      'SUPERSEDED',
    );
    expect(await orderStatus(w)).toBe('SIGNED');
    const now = await seen();
    expect(now).toMatchObject({ id: sub2.id, version: 2, status: 'SIGNED', lab: null });
    expect(now.results.find((r) => r.code === 'PB')?.valueNum).toBe('6.1');
    expect(
      await prisma.notification.count({
        where: { orgId: w.proc.orgId, type: 'RESULT_SET_AMENDED' },
      }),
    ).toBe(1);
  });

  it('the requester never sees drafts; a stranger sees nothing', async () => {
    const w = await acceptedOrder();
    await save(w);
    expect(
      await codeOf(runQuery('resultSet.get', { testOrderId: w.order.id }, ctxOf(w.proc))),
    ).toBe('E_NOT_FOUND');
    expect(
      (
        (await runQuery('resultSet.get', { testOrderId: w.order.id }, asTech(w)))
          .data as ResultSetDTO
      ).status,
    ).toBe('DRAFT');
    expect(
      await codeOf(
        runQuery('resultSet.get', { testOrderId: w.order.id }, ctxOf(await newOrg('S'))),
      ),
    ).toBe('E_NOT_FOUND');
  });
});

describe('resultSet.evaluate (P42, R9)', () => {
  type Evaluation = {
    overall: string;
    specVersionId: string;
    source: string;
    resultSetVersion: number | null;
    rows: { code: string; verdict: string; rule: string }[];
  };
  const evaluateAs = async (input: unknown, ctx: ReturnType<typeof ctxOf>) =>
    (await runQuery('resultSet.evaluate', input, ctx)).data as Evaluation;

  async function signedOrder(pb: string) {
    const w = await acceptedOrder();
    const sub = await submit(w, await save(w, undefined, pb));
    await runCommand(
      'resultSet.sign',
      { resultSetId: sub.id, expectedRowVersion: sub.rowVersion },
      asSigner(w),
    );
    return w;
  }

  it('evaluates the latest SIGNED set against the pinned version: PASS', async () => {
    const w = await signedOrder('4.2');
    const e = await evaluateAs({ testOrderId: w.order.id }, ctxOf(w.proc));
    expect(e).toMatchObject({
      overall: 'PASS',
      specVersionId: w.order.spec.id,
      source: 'SIGNED',
      resultSetVersion: 1,
    });
    expect(e.rows.map((r) => [r.code, r.verdict, r.rule])).toEqual([
      ['LOD', 'CONFORMING', 'MAX ≤ 10 · v1'],
      ['WITHANOLIDES', 'CONFORMING', 'MIN ≥ 0.3 · v1'],
      ['PB', 'CONFORMING', 'MAX ≤ 10 · v1'],
    ]);
  });

  it('FAIL when a value is out of limits', async () => {
    const w = await signedOrder('10.5');
    const e = await evaluateAs({ testOrderId: w.order.id }, ctxOf(w.proc));
    expect(e.overall).toBe('FAIL');
    expect(e.rows.find((r) => r.code === 'PB')?.verdict).toBe('NON_CONFORMING');
  });

  it('R9: uses the pinned version even after a newer version of the spec is approved', async () => {
    const w = await signedOrder('8');
    // Tighten the limit in a new version of the same spec: the order must still be judged on v1.
    const v1 = await prisma.specVersion.findUniqueOrThrow({ where: { id: w.order.spec.id } });
    await prisma.specVersion.update({ where: { id: v1.id }, data: { status: 'RETIRED' } });
    const v2 = await prisma.specVersion.create({
      data: { id: crypto.randomUUID(), specId: v1.specId, version: 2, status: 'APPROVED' },
    });
    await prisma.specParameter.create({
      data: {
        id: crypto.randomUUID(),
        specVersionId: v2.id,
        code: 'PB',
        name: 'PB',
        unit: 'ppm',
        method: 'ICP-MS',
        limitType: 'MAX',
        max: '5',
        requirement: 'REQUIRED',
        displayOrder: 0,
      },
    });
    const e = await evaluateAs({ testOrderId: w.order.id }, ctxOf(w.proc));
    expect(e).toMatchObject({ overall: 'PASS', specVersionId: v1.id });
  });

  it('a REQUIRED parameter without a result is MISSING → INCOMPLETE, never PASS (R9)', async () => {
    const w = await acceptedOrder();
    const partial = [
      { parameterId: w.params.LOD ?? '', valueNum: '7', unit: '%', method: 'Gravimetric' },
    ];
    const e = await evaluateAs({ testOrderId: w.order.id, draft: partial }, asTech(w));
    expect(e).toMatchObject({
      overall: 'INCOMPLETE',
      source: 'DRAFT_PREVIEW',
      resultSetVersion: null,
    });
    expect(e.rows.filter((r) => r.verdict === 'MISSING').map((r) => r.code)).toEqual([
      'WITHANOLIDES',
      'PB',
    ]);
  });

  it('draft preview is lab-only; the requester sees no unsigned set; strangers see nothing', async () => {
    const w = await acceptedOrder();
    const draft = await save(w);
    expect(
      await codeOf(
        runQuery('resultSet.evaluate', { testOrderId: w.order.id, draft: [] }, ctxOf(w.proc)),
      ),
    ).toBe('E_FORBIDDEN');
    expect(
      await codeOf(runQuery('resultSet.evaluate', { resultSetId: draft.id }, ctxOf(w.proc))),
    ).toBe('E_NOT_FOUND');
    expect(
      await codeOf(runQuery('resultSet.evaluate', { testOrderId: w.order.id }, ctxOf(w.proc))),
    ).toBe('E_NOT_FOUND');
    expect((await evaluateAs({ resultSetId: draft.id }, asTech(w))).source).toBe('RESULT_SET');
    expect(
      await codeOf(
        runQuery('resultSet.evaluate', { testOrderId: w.order.id }, ctxOf(await newOrg('S'))),
      ),
    ).toBe('E_NOT_FOUND');
  });
});
