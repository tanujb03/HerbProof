// Samples (SDD §9.2 sample, P40). Taking a sample is a SAMPLE operation through the operations
// ledger (planSample: R1, R6); the grams leave the lot and count as samples in the balance.

import { SampleCreateInput, SampleDTO, SampleSendInput, gramsToKgString } from '@herbproof/shared';

import { roles } from '../../core/authz/roles.js';
import { newId } from '../../core/clock.js';
import { defineCommand } from '../../core/command/defineCommand.js';
import { AppError } from '../../core/errors/AppError.js';
import { planSample } from '../operations/ledger.js';
import { applyPlan, lockLots } from '../operations/service.js';

import { sampleInclude, sampleOwner, toSampleDTO } from './dto.js';

import type { Preview } from '../../core/command/types.js';

export const sampleCreate = defineCommand({
  name: 'sample.create',
  tier: 'WRITE',
  roles: roles('sampling'),
  input: SampleCreateInput,
  output: SampleDTO,
  describe: {
    en: 'Take a sample from a lot for lab testing (the grams leave the lot)',
    hi: 'लैब जाँच के लिए लॉट से नमूना लें (यह मात्रा लॉट से घटती है)',
    mr: 'प्रयोगशाळा तपासणीसाठी लॉटमधून नमुना घ्या (हे प्रमाण लॉटमधून कमी होते)',
  },
  criticalFields: ['lotId', 'qtyKg'],
  codes: () => ({ OP: 1, SMP: 1 }),
  preview: async (_ctx, input, tx): Promise<Preview> => {
    const lot = await tx.lot.findUnique({
      where: { id: input.lotId },
      select: { code: true, qtyG: true },
    });
    return {
      title: `Sample ${lot?.code ?? 'lot'}`,
      lines: [
        {
          label: 'Lot',
          value: lot ? `${lot.code ?? input.lotId} (${gramsToKgString(lot.qtyG)} kg)` : input.lotId,
        },
        { label: 'Sample', value: `${gramsToKgString(input.qtyKg)} kg` },
        ...(input.sealId ? [{ label: 'Seal', value: input.sealId }] : []),
      ],
      effects: ['The sample quantity leaves the lot'],
    };
  },
  handler: async (ctx, input, tx, codes) => {
    const lots = await lockLots(tx, ctx, [input.lotId]);
    const lot = lots.get(input.lotId);
    if (!lot) throw new AppError('E_NOT_FOUND');
    const plan = planSample(ctx.orgId, lot, input.qtyKg);
    const op = await applyPlan(tx, {
      ctx,
      codes,
      type: 'SAMPLE',
      plan,
      lots,
      output: { materialId: lot.materialId, form: lot.form },
    });
    const sample = await tx.sample.create({
      data: {
        id: newId(),
        code: codes.take('SMP'),
        lotId: lot.id,
        qtyG: input.qtyKg,
        operationId: op.operation.id,
        takenBy: ctx.user.id,
        sealId: input.sealId ?? null,
      },
      include: sampleInclude,
    });
    return toSampleDTO(sample, ctx.orgId);
  },
  audit: (input, out) => [
    { entityType: 'SAMPLE', entityId: out.id, after: out },
    {
      entityType: 'OPERATION',
      entityId: out.operationId ?? out.id,
      after: { type: 'SAMPLE', code: out.operationCode },
    },
    {
      entityType: 'LOT',
      entityId: out.lot.id,
      after: { sampledG: input.qtyKg.toString(), sample: out.code },
    },
  ],
  copilot: { expose: true },
});

export const sampleSend = defineCommand({
  name: 'sample.send',
  tier: 'WRITE',
  roles: roles('sampling'),
  input: SampleSendInput,
  output: SampleDTO,
  describe: {
    en: 'Mark a sample as sent to the lab for one of its test orders',
    hi: 'नमूने को उसके किसी टेस्ट ऑर्डर के लिए लैब भेजा गया दर्ज करें',
    mr: 'नमुना त्याच्या एखाद्या चाचणी ऑर्डरसाठी प्रयोगशाळेत पाठवला असे नोंदवा',
  },
  criticalFields: ['sampleId', 'testOrderId'],
  handler: async (ctx, input, tx) => {
    const sample = await tx.sample.findUnique({
      where: { id: input.sampleId },
      include: sampleInclude,
    });
    if (!sample || sampleOwner(sample) !== ctx.orgId)
      throw new AppError('E_NOT_FOUND', { message: 'Sample not found.' });
    const order = await tx.testOrder.findUnique({ where: { id: input.testOrderId } });
    if (!order || order.sampleId !== sample.id || order.requestingOrgId !== ctx.orgId) {
      throw new AppError('E_NOT_FOUND', { message: 'Test order not found for this sample.' });
    }
    if (order.status !== 'REQUESTED' && order.status !== 'ACCEPTED') {
      throw new AppError('E_CONFLICT_VERSION', { message: `The test order is ${order.status}.` });
    }
    const { count } = await tx.sample.updateMany({
      where: { id: sample.id, status: 'CREATED' },
      data: { status: 'SENT' },
    });
    if (count !== 1)
      throw new AppError('E_CONFLICT_VERSION', {
        message: `The sample is already ${sample.status}.`,
      });
    const fresh = await tx.sample.findUniqueOrThrow({
      where: { id: sample.id },
      include: sampleInclude,
    });
    return toSampleDTO(fresh, ctx.orgId);
  },
  audit: (input, out) => [
    {
      entityType: 'SAMPLE',
      entityId: out.id,
      after: { status: out.status, testOrderId: input.testOrderId },
    },
  ],
  copilot: { expose: true },
});
