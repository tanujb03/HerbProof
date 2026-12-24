// Test orders (SDD §9.2 test_order, §10 TestOrder, P40). Requested by the org that took the sample,
// addressed to a partner lab (or the org's own lab), pinned to an APPROVED spec version.

import {
  TestOrderDTO,
  TestOrderRef,
  TestOrderRejectInput,
  TestOrderRequestInput,
  TestOrderRetestInput,
} from '@herbproof/shared';

import { orderedPair } from '../../core/authz/policies.js';
import { roles } from '../../core/authz/roles.js';
import { newId } from '../../core/clock.js';
import { defineCommand } from '../../core/command/defineCommand.js';
import { AppError } from '../../core/errors/AppError.js';
import { notify } from '../../core/notify/notify.js';
import { inOrder } from '../../db/inOrder.js';

import { sampleInclude, sampleOwner, testOrderInclude, toTestOrderDTO } from './dto.js';

import type { Ctx, Preview } from '../../core/command/types.js';
import type { Tx } from '../../db/tx.js';

/** A lab must be a LAB org; another org's lab needs an ACTIVE partner link (SDD §4.4). */
async function assertLab(tx: Tx, requesterOrgId: string, labOrgId: string): Promise<void> {
  const lab = await tx.organization.findUnique({
    where: { id: labOrgId },
    select: { kinds: true },
  });
  if (!lab?.kinds.includes('LAB')) {
    throw new AppError('E_VALIDATION', {
      message: 'Choose a laboratory organisation.',
      field: 'labOrgId',
    });
  }
  if (labOrgId === requesterOrgId) return; // in-house lab
  const [orgAId, orgBId] = orderedPair(requesterOrgId, labOrgId);
  const link = await tx.partnerLink.findUnique({
    where: { orgAId_orgBId: { orgAId, orgBId } },
    select: { status: true },
  });
  if (link?.status !== 'ACTIVE') {
    throw new AppError('E_PARTNER_REQUIRED', {
      message: 'Test orders need an active partner link with the lab.',
    });
  }
}

/** An order the active org is a party to (requester or lab); anyone else gets not-found (R12). */
export async function findOwnOrder(tx: Tx, ctx: Ctx, id: string) {
  const t = await tx.testOrder.findUnique({ where: { id }, include: testOrderInclude });
  if (!t || (t.requestingOrgId !== ctx.orgId && t.labOrgId !== ctx.orgId)) {
    throw new AppError('E_NOT_FOUND', { message: 'Test order not found.' });
  }
  return t;
}

function assertLabSide(ctx: Ctx, t: { labOrgId: string }): void {
  if (t.labOrgId !== ctx.orgId)
    throw new AppError('E_FORBIDDEN', { message: 'Only the lab can do this.' });
}

async function moveOrder(
  tx: Tx,
  id: string,
  from: 'REQUESTED',
  data: Parameters<Tx['testOrder']['updateMany']>[0]['data'],
) {
  const { count } = await tx.testOrder.updateMany({ where: { id, status: from }, data });
  if (count !== 1)
    throw new AppError('E_CONFLICT_VERSION', { message: 'This test order was already decided.' });
}

const orderAudit = (out: TestOrderDTO) => [
  { entityType: 'TEST_ORDER', entityId: out.id, after: { status: out.status, code: out.code } },
];

export const testOrderRequest = defineCommand({
  name: 'testOrder.request',
  tier: 'WRITE',
  roles: roles('testRequest'),
  input: TestOrderRequestInput,
  output: TestOrderDTO,
  describe: {
    en: 'Request lab testing of a sample against an approved spec version',
    hi: 'स्वीकृत स्पेक संस्करण के अनुसार नमूने की लैब जाँच का अनुरोध करें',
    mr: 'मंजूर स्पेक आवृत्तीनुसार नमुन्याच्या प्रयोगशाळा तपासणीची विनंती करा',
  },
  criticalFields: ['sampleId', 'labOrgId', 'specVersionId'],
  codes: () => ({ TO: 1 }),
  preview: async (_ctx, input, tx): Promise<Preview> => {
    const [sample, lab, version] = await inOrder([
      tx.sample.findUnique({ where: { id: input.sampleId }, select: { code: true } }),
      tx.organization.findUnique({ where: { id: input.labOrgId }, select: { name: true } }),
      tx.specVersion.findUnique({
        where: { id: input.specVersionId },
        select: { version: true, status: true, spec: { select: { name: true } } },
      }),
    ]);
    return {
      title: `Test ${sample?.code ?? 'sample'}`,
      lines: [
        { label: 'Sample', value: sample?.code ?? input.sampleId },
        { label: 'Lab', value: lab?.name ?? input.labOrgId },
        {
          label: 'Spec',
          value: version
            ? `${version.spec.name} v${String(version.version)} (${version.status})`
            : input.specVersionId,
        },
      ],
      effects: ['The spec version is pinned on the order', 'The lab is notified'],
    };
  },
  handler: async (ctx, input, tx, codes) => {
    const sample = await tx.sample.findUnique({
      where: { id: input.sampleId },
      include: { ...sampleInclude, lot: { select: { materialId: true, form: true } } },
    });
    if (!sample || sampleOwner(sample) !== ctx.orgId)
      throw new AppError('E_NOT_FOUND', { message: 'Sample not found.' });
    if (sample.status === 'REJECTED' || sample.status === 'CONSUMED') {
      throw new AppError('E_VALIDATION', {
        message: `The sample is ${sample.status}.`,
        field: 'sampleId',
      });
    }
    const version = await tx.specVersion.findUnique({
      where: { id: input.specVersionId },
      include: { spec: true },
    });
    if (!version || version.spec.orgId !== ctx.orgId)
      throw new AppError('E_NOT_FOUND', { message: 'Spec version not found.' });
    if (version.status !== 'APPROVED') throw new AppError('E_SPEC_NOT_APPROVED');
    if (
      version.spec.materialId !== sample.lot.materialId ||
      version.spec.form !== sample.lot.form
    ) {
      throw new AppError('E_VALIDATION', {
        message: 'The spec is for another material or form.',
        field: 'specVersionId',
      });
    }
    await assertLab(tx, ctx.orgId, input.labOrgId);

    const order = await tx.testOrder.create({
      data: {
        id: newId(),
        code: codes.take('TO'),
        sampleId: sample.id,
        requestingOrgId: ctx.orgId,
        labOrgId: input.labOrgId,
        specVersionId: version.id,
        requestedBy: ctx.user.id,
      },
      include: testOrderInclude,
    });
    await notify(tx, {
      orgId: order.labOrgId,
      type: 'TEST_ORDER_REQUESTED',
      entityType: 'TEST_ORDER',
      entityId: order.id,
      payload: { code: order.code, sample: sample.code, from: order.requestingOrg.name },
    });
    return toTestOrderDTO(order, ctx.orgId);
  },
  audit: (_input, out) => orderAudit(out),
  copilot: { expose: true },
});

export const testOrderRetest = defineCommand({
  name: 'testOrder.retest',
  tier: 'WRITE',
  roles: roles('testRequest'),
  input: TestOrderRetestInput,
  output: TestOrderDTO,
  describe: {
    en: 'Order a retest of a signed test order (same sample, lab and spec version)',
    hi: 'हस्ताक्षरित टेस्ट ऑर्डर की दोबारा जाँच का अनुरोध करें (वही नमूना, लैब और स्पेक)',
    mr: 'स्वाक्षरी झालेल्या चाचणी ऑर्डरची पुनर्तपासणी मागवा (तोच नमुना, प्रयोगशाळा व स्पेक)',
  },
  criticalFields: ['parentId', 'reason'],
  codes: () => ({ TO: 1 }),
  handler: async (ctx, input, tx, codes) => {
    const parent = await findOwnOrder(tx, ctx, input.parentId);
    if (parent.requestingOrgId !== ctx.orgId) {
      throw new AppError('E_FORBIDDEN', {
        message: 'Only the requesting organisation can order a retest.',
      });
    }
    if (parent.status !== 'SIGNED') {
      throw new AppError('E_VALIDATION', {
        message: 'Only a signed test order can be retested.',
        field: 'parentId',
      });
    }
    if (parent.sample.status === 'REJECTED' || parent.sample.status === 'CONSUMED') {
      throw new AppError('E_VALIDATION', {
        message: `The sample is ${parent.sample.status}; take a new sample.`,
      });
    }
    await assertLab(tx, ctx.orgId, parent.labOrgId);
    const order = await tx.testOrder.create({
      data: {
        id: newId(),
        code: codes.take('TO'),
        sampleId: parent.sampleId,
        requestingOrgId: ctx.orgId,
        labOrgId: parent.labOrgId,
        // The retest is judged against the same pinned version as its parent, so they compare.
        specVersionId: parent.specVersionId,
        requestedBy: ctx.user.id,
        parentTestOrderId: parent.id,
        retestReason: input.reason,
      },
      include: testOrderInclude,
    });
    await notify(tx, {
      orgId: order.labOrgId,
      type: 'TEST_ORDER_RETEST',
      entityType: 'TEST_ORDER',
      entityId: order.id,
      payload: { code: order.code, parent: parent.code, reason: input.reason },
    });
    return toTestOrderDTO(order, ctx.orgId);
  },
  audit: (_input, out) => orderAudit(out),
  copilot: { expose: true },
});

export const testOrderAccept = defineCommand({
  name: 'testOrder.accept',
  tier: 'WRITE',
  roles: roles('labDecide'),
  input: TestOrderRef,
  output: TestOrderDTO,
  describe: {
    en: 'Accept a test order addressed to your lab',
    hi: 'अपनी लैब को भेजा गया टेस्ट ऑर्डर स्वीकार करें',
    mr: 'तुमच्या प्रयोगशाळेला आलेली चाचणी ऑर्डर स्वीकारा',
  },
  criticalFields: ['testOrderId'],
  handler: async (ctx, input, tx) => {
    const t = await findOwnOrder(tx, ctx, input.testOrderId);
    assertLabSide(ctx, t);
    await moveOrder(tx, t.id, 'REQUESTED', { status: 'ACCEPTED', decidedBy: ctx.user.id });
    await tx.sample.updateMany({
      where: { id: t.sampleId, status: { in: ['CREATED', 'SENT'] } },
      data: { status: 'RECEIVED' },
    });
    await notify(tx, {
      orgId: t.requestingOrgId,
      type: 'TEST_ORDER_ACCEPTED',
      entityType: 'TEST_ORDER',
      entityId: t.id,
      payload: { code: t.code, lab: t.labOrg.name },
    });
    return toTestOrderDTO(
      await tx.testOrder.findUniqueOrThrow({ where: { id: t.id }, include: testOrderInclude }),
      ctx.orgId,
    );
  },
  audit: (_input, out) => [
    ...orderAudit(out),
    { entityType: 'SAMPLE', entityId: out.sample.id, after: { status: out.sample.status } },
  ],
  copilot: { expose: true },
});

export const testOrderReject = defineCommand({
  name: 'testOrder.reject',
  tier: 'WRITE',
  roles: roles('labDecide'),
  input: TestOrderRejectInput,
  output: TestOrderDTO,
  describe: {
    en: 'Reject a test order addressed to your lab, with a reason',
    hi: 'अपनी लैब को भेजा गया टेस्ट ऑर्डर कारण सहित अस्वीकार करें',
    mr: 'तुमच्या प्रयोगशाळेला आलेली चाचणी ऑर्डर कारणासह नाकारा',
  },
  criticalFields: ['testOrderId', 'reason'],
  handler: async (ctx, input, tx) => {
    const t = await findOwnOrder(tx, ctx, input.testOrderId);
    assertLabSide(ctx, t);
    await moveOrder(tx, t.id, 'REQUESTED', {
      status: 'REJECTED',
      decidedBy: ctx.user.id,
      rejectReason: input.reason,
    });
    // The physical sample was refused by the lab (e.g. seal broken, too little material).
    await tx.sample.updateMany({
      where: { id: t.sampleId, status: { in: ['CREATED', 'SENT'] } },
      data: { status: 'REJECTED' },
    });
    await notify(tx, {
      orgId: t.requestingOrgId,
      type: 'TEST_ORDER_REJECTED',
      entityType: 'TEST_ORDER',
      entityId: t.id,
      payload: { code: t.code, lab: t.labOrg.name, reason: input.reason },
    });
    return toTestOrderDTO(
      await tx.testOrder.findUniqueOrThrow({ where: { id: t.id }, include: testOrderInclude }),
      ctx.orgId,
    );
  },
  audit: (_input, out) => [
    ...orderAudit(out),
    { entityType: 'SAMPLE', entityId: out.sample.id, after: { status: out.sample.status } },
  ],
  copilot: { expose: true },
});
