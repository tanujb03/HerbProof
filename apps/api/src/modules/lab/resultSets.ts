// Result sets (SDD §9.2 result_set/result, §10 ResultSet, §13.4; R3, R4, R11). Lab-side only:
// LAB_TECH enters and submits, LAB_SIGNATORY returns, signs (RESERVED) and starts amendments.
// Every state change is conditional on the state (and row_version) the actor saw.
import { v7 as uuidv7 } from 'uuid';

import {
  ResultSetDTO,
  ResultSetReturnInput,
  ResultSetSaveDraftInput,
  ResultSetSignInput,
  ResultSetStartAmendmentInput,
  ResultSetSubmitInput,
} from '@herbproof/shared';

import { roles } from '../../core/authz/roles.js';
import { defineCommand } from '../../core/command/defineCommand.js';
import { decimalToString } from '../../core/decimal.js';
import { AppError } from '../../core/errors/AppError.js';
import { notify } from '../../core/notify/notify.js';
import { isUniqueViolation } from '../catalog/service.js';

import { findOwnOrder } from './testOrders.js';

import type { Ctx, Preview } from '../../core/command/types.js';
import type { Tx } from '../../db/tx.js';
import type { Prisma } from '../../generated/prisma/client.js';

export const resultSetInclude = {
  testOrder: { select: { id: true, code: true, labOrgId: true, requestingOrgId: true } },
  signer: { select: { name: true } },
  results: {
    include: { parameter: { select: { code: true, name: true, displayOrder: true } } },
  },
} satisfies Prisma.ResultSetInclude;
export type ResultSetRow = Prisma.ResultSetGetPayload<{ include: typeof resultSetInclude }>;

const dec = decimalToString;

export function toResultSetDTO(rs: ResultSetRow, viewerOrgId: string): ResultSetDTO {
  const isLab = rs.testOrder.labOrgId === viewerOrgId;
  return {
    id: rs.id,
    testOrderId: rs.testOrderId,
    testOrderCode: rs.testOrder.code,
    version: rs.version,
    status: rs.status,
    submittedAt: rs.submittedAt?.toISOString() ?? null,
    signedAt: rs.signedAt?.toISOString() ?? null,
    signedByName: rs.signer?.name ?? null,
    amendsResultSetId: rs.amendsResultSetId,
    amendmentReason: rs.amendmentReason,
    coaEvidenceId: rs.coaEvidenceId,
    rowVersion: rs.rowVersion,
    lab: isLab
      ? { enteredBy: rs.enteredBy, submittedBy: rs.submittedBy, returnReason: rs.returnReason }
      : null,
    results: [...rs.results]
      .sort((a, b) => a.parameter.displayOrder - b.parameter.displayOrder)
      .map((r) => ({
        parameterId: r.parameterId,
        code: r.parameter.code,
        name: r.parameter.name,
        valueNum: dec(r.valueNum),
        valueText: r.valueText,
        unit: r.unit,
        method: r.method,
        lod: dec(r.lod),
        loq: dec(r.loq),
        notTested: r.notTested,
        remark: r.remark,
      })),
  };
}

const load = (tx: Tx, id: string) =>
  tx.resultSet.findUniqueOrThrow({ where: { id }, include: resultSetInclude });

/** A result set of an order addressed to the active org's lab; others: not found / forbidden. */
async function labSet(tx: Tx, ctx: Ctx, resultSetId: string) {
  const rs = await tx.resultSet.findUnique({
    where: { id: resultSetId },
    include: resultSetInclude,
  });
  const order = rs?.testOrder;
  if (!rs || !order || (order.labOrgId !== ctx.orgId && order.requestingOrgId !== ctx.orgId)) {
    throw new AppError('E_NOT_FOUND', { message: 'Result set not found.' });
  }
  if (order.labOrgId !== ctx.orgId)
    throw new AppError('E_FORBIDDEN', { message: 'Only the lab can do this.' });
  return rs;
}

/** Conditional state change: only from `from` at the row_version the actor saw. */
async function moveSet(
  tx: Tx,
  id: string,
  from: Prisma.ResultSetWhereInput['status'],
  rowVersion: number | undefined,
  data: Prisma.ResultSetUncheckedUpdateManyInput,
): Promise<void> {
  const { count } = await tx.resultSet.updateMany({
    where: { id, status: from, ...(rowVersion !== undefined && { rowVersion }) },
    data: { ...data, rowVersion: { increment: 1 } },
  });
  if (count !== 1) throw new AppError('E_CONFLICT_VERSION');
}

const setAudit = (out: ResultSetDTO) => [
  {
    entityType: 'RESULT_SET',
    entityId: out.id,
    after: {
      status: out.status,
      version: out.version,
      results: out.results.length,
      coa: out.coaEvidenceId,
    },
  },
];

export const resultSetSaveDraft = defineCommand({
  name: 'resultSet.saveDraft',
  tier: 'DRAFT',
  roles: roles('labEntry'),
  input: ResultSetSaveDraftInput,
  output: ResultSetDTO,
  describe: {
    en: 'Save draft lab results for a test order (creates or edits the open version)',
    hi: 'टेस्ट ऑर्डर के लिए लैब परिणाम का मसौदा सहेजें',
    mr: 'चाचणी ऑर्डरसाठी प्रयोगशाळा निकालांचा मसुदा जतन करा',
  },
  handler: async (ctx, input, tx) => {
    const order = await findOwnOrder(tx, ctx, input.testOrderId);
    if (order.labOrgId !== ctx.orgId)
      throw new AppError('E_FORBIDDEN', { message: 'Only the lab can enter results.' });
    if (!['ACCEPTED', 'IN_PROGRESS', 'SUBMITTED', 'SIGNED'].includes(order.status)) {
      throw new AppError('E_VALIDATION', {
        message: `The test order is ${order.status}; accept it first.`,
      });
    }
    const allowed = new Set(order.specVersion.parameters.map((p) => p.id));
    const stray = input.results.find((r) => !allowed.has(r.parameterId));
    if (stray) {
      throw new AppError('E_VALIDATION', {
        message: 'A result is for a parameter not in the pinned spec version.',
        field: 'results',
      });
    }

    const latest = await tx.resultSet.findFirst({
      where: { testOrderId: order.id },
      orderBy: { version: 'desc' },
    });
    let setId: string;
    if (!latest) {
      setId = uuidv7();
      try {
        await tx.resultSet.create({
          data: { id: setId, testOrderId: order.id, version: 1, enteredBy: ctx.user.id },
        });
      } catch (e) {
        if (isUniqueViolation(e)) throw new AppError('E_CONFLICT_VERSION');
        throw e;
      }
      // First save: ACCEPTED → IN_PROGRESS (SDD §10).
      await tx.testOrder.updateMany({
        where: { id: order.id, status: 'ACCEPTED' },
        data: { status: 'IN_PROGRESS' },
      });
    } else if (latest.status === 'DRAFT' || latest.status === 'RETURNED') {
      if (input.expectedRowVersion === undefined) {
        throw new AppError('E_CONFLICT_VERSION', { message: 'Reload the results before saving.' });
      }
      // RETURNED → DRAFT: the same version becomes editable again.
      await moveSet(tx, latest.id, { in: ['DRAFT', 'RETURNED'] }, input.expectedRowVersion, {
        status: 'DRAFT',
      });
      await tx.result.deleteMany({ where: { resultSetId: latest.id } });
      setId = latest.id;
    } else if (latest.status === 'SUBMITTED') {
      throw new AppError('E_CONFLICT_VERSION', {
        message: 'These results are submitted; they must be returned before editing.',
      });
    } else {
      throw new AppError('E_VALIDATION', {
        message: 'Signed results are final; start an amendment to change them.',
      });
    }

    if (input.results.length > 0) {
      await tx.result.createMany({
        data: input.results.map((r) => ({
          id: uuidv7(),
          resultSetId: setId,
          parameterId: r.parameterId,
          valueNum: r.valueNum ?? null,
          valueText: r.valueText ?? null,
          unit: r.unit,
          method: r.method,
          lod: r.lod ?? null,
          loq: r.loq ?? null,
          notTested: r.notTested,
          remark: r.remark ?? null,
        })),
      });
    }
    return toResultSetDTO(await load(tx, setId), ctx.orgId);
  },
  audit: (_input, out) => setAudit(out),
  copilot: { expose: true },
});

export const resultSetSubmit = defineCommand({
  name: 'resultSet.submit',
  tier: 'WRITE',
  roles: roles('labEntry'),
  input: ResultSetSubmitInput,
  output: ResultSetDTO,
  describe: {
    en: 'Submit draft results with the certificate of analysis for the signatory',
    hi: 'विश्लेषण प्रमाणपत्र के साथ परिणाम हस्ताक्षरकर्ता को भेजें',
    mr: 'विश्लेषण प्रमाणपत्रासह निकाल स्वाक्षरीकर्त्याकडे पाठवा',
  },
  criticalFields: ['resultSetId', 'coaEvidenceId'],
  preview: async (ctx, input, tx): Promise<Preview> => {
    const rs = await labSet(tx, ctx, input.resultSetId);
    return {
      title: `Submit ${rs.testOrder.code} v${String(rs.version)}`,
      lines: [
        { label: 'Test order', value: rs.testOrder.code },
        { label: 'Results', value: String(rs.results.length) },
      ],
      effects: ['A signatory other than you must sign it'],
    };
  },
  handler: async (ctx, input, tx) => {
    const rs = await labSet(tx, ctx, input.resultSetId);
    if (rs.results.length === 0)
      throw new AppError('E_VALIDATION', { message: 'Enter results before submitting.' });
    const coa = await tx.evidence.findUnique({ where: { id: input.coaEvidenceId } });
    const coaFits =
      coa?.orgId === ctx.orgId &&
      ((coa.linkedType === 'TEST_ORDER' && coa.linkedId === rs.testOrderId) ||
        (coa.linkedType === 'RESULT_SET' && coa.linkedId === rs.id));
    if (!coaFits) {
      throw new AppError('E_VALIDATION', {
        message: 'Upload the certificate of analysis to this test order first.',
        field: 'coaEvidenceId',
      });
    }
    await moveSet(tx, rs.id, 'DRAFT', input.expectedRowVersion, {
      status: 'SUBMITTED',
      submittedBy: ctx.user.id,
      submittedAt: new Date(),
      coaEvidenceId: coa.id,
    });
    // An amendment flows on its own; the order stays SIGNED (SDD §10).
    if (rs.amendsResultSetId === null) {
      await tx.testOrder.updateMany({
        where: { id: rs.testOrderId, status: 'IN_PROGRESS' },
        data: { status: 'SUBMITTED' },
      });
    }
    await notify(tx, {
      orgId: ctx.orgId,
      roleTarget: 'LAB_SIGNATORY',
      type: 'RESULT_SET_SUBMITTED',
      entityType: 'RESULT_SET',
      entityId: rs.id,
      payload: { testOrder: rs.testOrder.code, version: rs.version },
    });
    return toResultSetDTO(await load(tx, rs.id), ctx.orgId);
  },
  audit: (_input, out) => setAudit(out),
  copilot: { expose: true },
});

export const resultSetReturn = defineCommand({
  name: 'resultSet.return',
  tier: 'WRITE',
  roles: roles('labSign'),
  input: ResultSetReturnInput,
  output: ResultSetDTO,
  describe: {
    en: 'Return submitted results to the analyst for correction, with a reason',
    hi: 'जमा किए गए परिणाम सुधार के लिए कारण सहित विश्लेषक को लौटाएँ',
    mr: 'सादर केलेले निकाल दुरुस्तीसाठी कारणासह विश्लेषकाकडे परत करा',
  },
  criticalFields: ['resultSetId', 'reason'],
  handler: async (ctx, input, tx) => {
    const rs = await labSet(tx, ctx, input.resultSetId);
    await moveSet(tx, rs.id, 'SUBMITTED', undefined, {
      status: 'RETURNED',
      returnReason: input.reason,
    });
    if (rs.amendsResultSetId === null) {
      // SUBMITTED → IN_PROGRESS (returned), SDD §10.
      await tx.testOrder.updateMany({
        where: { id: rs.testOrderId, status: 'SUBMITTED' },
        data: { status: 'IN_PROGRESS' },
      });
    }
    if (rs.submittedBy) {
      await notify(tx, {
        orgId: ctx.orgId,
        userId: rs.submittedBy,
        type: 'RESULT_SET_RETURNED',
        entityType: 'RESULT_SET',
        entityId: rs.id,
        payload: { testOrder: rs.testOrder.code, version: rs.version, reason: input.reason },
      });
    }
    return toResultSetDTO(await load(tx, rs.id), ctx.orgId);
  },
  audit: (_input, out) => setAudit(out),
  copilot: { expose: true },
});

export const resultSetSign = defineCommand({
  name: 'resultSet.sign',
  tier: 'RESERVED',
  roles: roles('labSign'),
  input: ResultSetSignInput,
  output: ResultSetDTO,
  describe: {
    en: 'Sign submitted results (a person other than the submitter; never the Copilot)',
    hi: 'जमा किए गए परिणाम पर हस्ताक्षर करें (जमा करने वाले से अलग व्यक्ति)',
    mr: 'सादर केलेल्या निकालांवर स्वाक्षरी करा (सादर करणाऱ्यापेक्षा वेगळी व्यक्ती)',
  },
  criticalFields: ['resultSetId'],
  preview: async (ctx, input, tx): Promise<Preview> => {
    const rs = await labSet(tx, ctx, input.resultSetId);
    return {
      title: `Sign ${rs.testOrder.code} v${String(rs.version)}`,
      lines: rs.results.map((r) => ({
        label: r.parameter.code,
        value: r.notTested ? 'not tested' : `${dec(r.valueNum) ?? r.valueText ?? ''} ${r.unit}`,
      })),
      effects: [
        'Signed results can never be edited, only amended by a new version',
        ...(rs.amendsResultSetId ? ['The previous version becomes SUPERSEDED'] : []),
        'The requesting organisation is notified',
      ],
    };
  },
  handler: async (ctx, input, tx) => {
    const rs = await labSet(tx, ctx, input.resultSetId);
    if (rs.status !== 'SUBMITTED')
      throw new AppError('E_CONFLICT_VERSION', { message: `The result set is ${rs.status}.` });
    // R4: never the person who submitted it, even if they hold both roles.
    if (rs.submittedBy === ctx.user.id) throw new AppError('E_SOD_SIGNER_IS_SUBMITTER');
    await moveSet(tx, rs.id, 'SUBMITTED', input.expectedRowVersion, {
      status: 'SIGNED',
      signedBy: ctx.user.id,
      signedAt: new Date(),
    });
    if (rs.amendsResultSetId) {
      // The only change the R3 trigger allows on a signed row.
      await tx.resultSet.update({
        where: { id: rs.amendsResultSetId },
        data: { status: 'SUPERSEDED' },
      });
    } else {
      await tx.testOrder.updateMany({
        where: { id: rs.testOrderId, status: 'SUBMITTED' },
        data: { status: 'SIGNED' },
      });
    }
    await notify(tx, {
      orgId: rs.testOrder.requestingOrgId,
      type: rs.amendsResultSetId ? 'RESULT_SET_AMENDED' : 'RESULT_SET_SIGNED',
      entityType: 'TEST_ORDER',
      entityId: rs.testOrderId,
      payload: { testOrder: rs.testOrder.code, version: rs.version },
    });
    return toResultSetDTO(await load(tx, rs.id), ctx.orgId);
  },
  audit: (_input, out) => [
    ...setAudit(out),
    ...(out.amendsResultSetId
      ? [
          {
            entityType: 'RESULT_SET',
            entityId: out.amendsResultSetId,
            after: { status: 'SUPERSEDED', by: out.id },
          },
        ]
      : [{ entityType: 'TEST_ORDER', entityId: out.testOrderId, after: { status: 'SIGNED' } }]),
  ],
  copilot: { expose: true },
});

export const resultSetStartAmendment = defineCommand({
  name: 'resultSet.startAmendment',
  tier: 'WRITE',
  roles: roles('labSign'),
  input: ResultSetStartAmendmentInput,
  output: ResultSetDTO,
  describe: {
    en: 'Start an amendment of signed results: a new draft version copied from the signed one',
    hi: 'हस्ताक्षरित परिणामों में संशोधन शुरू करें: नया मसौदा संस्करण',
    mr: 'स्वाक्षरी झालेल्या निकालांची दुरुस्ती सुरू करा: नवी मसुदा आवृत्ती',
  },
  criticalFields: ['testOrderId', 'reason'],
  handler: async (ctx, input, tx) => {
    const order = await findOwnOrder(tx, ctx, input.testOrderId);
    if (order.labOrgId !== ctx.orgId)
      throw new AppError('E_FORBIDDEN', { message: 'Only the lab can amend results.' });
    const latest = await tx.resultSet.findFirst({
      where: { testOrderId: order.id },
      orderBy: { version: 'desc' },
      include: { results: true },
    });
    if (order.status !== 'SIGNED' || !latest) {
      throw new AppError('E_VALIDATION', { message: 'Only signed results can be amended.' });
    }
    if (latest.status !== 'SIGNED') {
      throw new AppError('E_CONFLICT_VERSION', { message: 'An amendment is already open.' });
    }
    const id = uuidv7();
    try {
      await tx.resultSet.create({
        data: {
          id,
          testOrderId: order.id,
          version: latest.version + 1,
          enteredBy: ctx.user.id,
          amendsResultSetId: latest.id,
          amendmentReason: input.reason,
        },
      });
    } catch (e) {
      if (isUniqueViolation(e))
        throw new AppError('E_CONFLICT_VERSION', { message: 'An amendment is already open.' });
      throw e;
    }
    if (latest.results.length > 0) {
      await tx.result.createMany({
        data: latest.results.map((r) => ({
          id: uuidv7(),
          resultSetId: id,
          parameterId: r.parameterId,
          valueNum: r.valueNum,
          valueText: r.valueText,
          unit: r.unit,
          method: r.method,
          lod: r.lod,
          loq: r.loq,
          notTested: r.notTested,
          remark: r.remark,
        })),
      });
    }
    return toResultSetDTO(await load(tx, id), ctx.orgId);
  },
  audit: (input, out) => [
    ...setAudit(out),
    {
      entityType: 'RESULT_SET',
      entityId: out.amendsResultSetId ?? out.id,
      after: { amendedBy: out.id, reason: input.reason },
    },
  ],
  copilot: { expose: true },
});
