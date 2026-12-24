// Transfer commands (SDD §9.2, §10 Transfer, §13.2): dispatch (whole lot), cancel (sender, before
// receipt), receive (receiver, with damage/shortage). Lot rows are locked first (R1); the transfer
// changes state only from DISPATCHED, conditionally, so a second receive/cancel is a conflict.

import {
  TransferDTO,
  TransferDispatchInput,
  TransferReceiveInput,
  TransferRef,
  gramsToKgString,
} from '@herbproof/shared';

import { orderedPair } from '../../core/authz/policies.js';
import { roles } from '../../core/authz/roles.js';
import { newId, now } from '../../core/clock.js';
import { defineCommand } from '../../core/command/defineCommand.js';
import { AppError } from '../../core/errors/AppError.js';
import { notify } from '../../core/notify/notify.js';
import { inOrder } from '../../db/inOrder.js';
import { lockLotsForUpdate } from '../../db/typed.js';
import { invalidateLineage } from '../lineage/cache.js';
import { assertDispatchable, planReceive } from '../operations/ledger.js';
import { lockLots } from '../operations/service.js';

import { toTransferDTO, transferInclude } from './dto.js';

import type { Ctx, Preview } from '../../core/command/types.js';
import type { Tx } from '../../db/tx.js';

const kg = (g: bigint) => `${gramsToKgString(g)} kg`;

async function assertActivePartner(tx: Tx, a: string, b: string): Promise<void> {
  const [orgAId, orgBId] = orderedPair(a, b);
  const link = await tx.partnerLink.findUnique({
    where: { orgAId_orgBId: { orgAId, orgBId } },
    select: { status: true },
  });
  if (link?.status !== 'ACTIVE') {
    throw new AppError('E_PARTNER_REQUIRED', {
      message: 'Transfers need an active partner link with the receiving organisation.',
    });
  }
}

/** A transfer the active org is a party to; anyone else gets not-found (R12). */
async function findOwnTransfer(tx: Tx, ctx: Ctx, transferId: string) {
  const t = await tx.transfer.findUnique({ where: { id: transferId }, include: transferInclude });
  if (!t || (t.fromOrgId !== ctx.orgId && t.toOrgId !== ctx.orgId)) {
    throw new AppError('E_NOT_FOUND', { message: 'Transfer not found.' });
  }
  return t;
}

/** Move DISPATCHED → `to` only if still DISPATCHED (the lot lock serialises competitors). */
async function closeTransfer(
  tx: Tx,
  id: string,
  data: Parameters<Tx['transfer']['updateMany']>[0]['data'],
) {
  const { count } = await tx.transfer.updateMany({ where: { id, status: 'DISPATCHED' }, data });
  if (count !== 1) {
    throw new AppError('E_CONFLICT_VERSION', {
      message: 'This transfer was already received or cancelled.',
    });
  }
}

const auditTransfer = (out: TransferDTO, lotAfter: Record<string, unknown>) => [
  { entityType: 'TRANSFER', entityId: out.id, after: out },
  { entityType: 'LOT', entityId: out.lot.id, after: { ...lotAfter, transfer: out.code } },
];

export const transferDispatch = defineCommand({
  name: 'transfer.dispatch',
  tier: 'WRITE',
  roles: roles('custody'),
  input: TransferDispatchInput,
  output: TransferDTO,
  describe: {
    en: 'Dispatch a whole lot to a partner organisation (split first to send part of it)',
    hi: 'पूरा लॉट किसी साझेदार संगठन को भेजें (हिस्सा भेजने के लिए पहले बाँटें)',
    mr: 'संपूर्ण लॉट भागीदार संस्थेला पाठवा (काही भाग पाठवायचा असल्यास आधी विभागा)',
  },
  criticalFields: ['lotId', 'toOrgId'],
  codes: () => ({ TR: 1 }),
  preview: async (_ctx, input, tx): Promise<Preview> => {
    const [lot, to] = await inOrder([
      tx.lot.findUnique({ where: { id: input.lotId }, select: { code: true, qtyG: true } }),
      tx.organization.findUnique({ where: { id: input.toOrgId }, select: { name: true } }),
    ]);
    return {
      title: `Dispatch ${lot?.code ?? 'lot'}`,
      lines: [
        { label: 'Lot', value: lot?.code ?? input.lotId },
        { label: 'Quantity (whole lot)', value: lot ? kg(lot.qtyG) : '—' },
        { label: 'To', value: to?.name ?? input.toOrgId },
        ...(input.carrierRef ? [{ label: 'Carrier', value: input.carrierRef }] : []),
      ],
      effects: ['The lot goes IN_TRANSIT and cannot be used until received or cancelled'],
    };
  },
  handler: async (ctx, input, tx, codes) => {
    if (input.toOrgId === ctx.orgId) {
      throw new AppError('E_VALIDATION', {
        message: 'Choose another organisation.',
        field: 'toOrgId',
      });
    }
    const lot = (await lockLots(tx, ctx, [input.lotId])).get(input.lotId);
    if (!lot) throw new AppError('E_NOT_FOUND');
    assertDispatchable(ctx.orgId, lot);
    await assertActivePartner(tx, ctx.orgId, input.toOrgId);

    const t = await tx.transfer.create({
      data: {
        id: newId(),
        code: codes.take('TR'),
        lotId: lot.id,
        fromOrgId: ctx.orgId,
        toOrgId: input.toOrgId,
        dispatchedG: lot.qtyG,
        carrierRef: input.carrierRef ?? null,
        conditionNote: input.conditionNote ?? null,
        dispatchedBy: ctx.user.id,
      },
      include: transferInclude,
    });
    await tx.lot.update({
      where: { id: lot.id },
      data: { status: 'IN_TRANSIT', rowVersion: { increment: 1 } },
    });
    invalidateLineage(tx, [lot.id]);
    await notify(tx, {
      orgId: input.toOrgId,
      type: 'TRANSFER_INCOMING',
      entityType: 'TRANSFER',
      entityId: t.id,
      payload: {
        code: t.code,
        lotCode: lot.code,
        qtyKg: gramsToKgString(lot.qtyG),
        from: t.fromOrg.name,
      },
    });
    return toTransferDTO(t, ctx.orgId);
  },
  audit: (_input, out) => auditTransfer(out, { status: 'IN_TRANSIT' }),
  copilot: { expose: true },
});

export const transferCancel = defineCommand({
  name: 'transfer.cancel',
  tier: 'WRITE',
  roles: roles('custody'),
  input: TransferRef,
  output: TransferDTO,
  describe: {
    en: 'Cancel a dispatched transfer before it is received; the lot becomes usable again',
    hi: 'प्राप्ति से पहले भेजे गए ट्रांसफ़र को रद्द करें; लॉट फिर से उपयोग योग्य होगा',
    mr: 'स्वीकारण्यापूर्वी पाठवलेले हस्तांतरण रद्द करा; लॉट पुन्हा वापरता येईल',
  },
  criticalFields: ['transferId'],
  preview: async (ctx, input, tx): Promise<Preview> => {
    const t = await findOwnTransfer(tx, ctx, input.transferId);
    return {
      title: `Cancel ${t.code}`,
      lines: [
        { label: 'Lot', value: t.lot.code ?? t.lot.id },
        { label: 'To', value: t.toOrg.name },
        { label: 'Quantity', value: kg(t.dispatchedG) },
      ],
      effects: ['The lot returns to ACTIVE with you'],
    };
  },
  handler: async (ctx, input, tx) => {
    const t = await findOwnTransfer(tx, ctx, input.transferId);
    if (t.fromOrgId !== ctx.orgId) {
      throw new AppError('E_FORBIDDEN', { message: 'Only the sender can cancel a transfer.' });
    }
    await lockLotsForUpdate(tx, [t.lotId]);
    await closeTransfer(tx, t.id, { status: 'CANCELLED' });
    await tx.lot.update({
      where: { id: t.lotId },
      data: { status: 'ACTIVE', rowVersion: { increment: 1 } },
    });
    invalidateLineage(tx, [t.lotId]);
    await notify(tx, {
      orgId: t.toOrgId,
      type: 'TRANSFER_CANCELLED',
      entityType: 'TRANSFER',
      entityId: t.id,
      payload: { code: t.code, lotCode: t.lot.code },
    });
    const fresh = await tx.transfer.findUniqueOrThrow({
      where: { id: t.id },
      include: transferInclude,
    });
    return toTransferDTO(fresh, ctx.orgId);
  },
  audit: (_input, out) => auditTransfer(out, { status: 'ACTIVE' }),
  copilot: { expose: true },
});

export const transferReceive = defineCommand({
  name: 'transfer.receive',
  tier: 'WRITE',
  roles: roles('custody'),
  input: TransferReceiveInput,
  output: TransferDTO,
  describe: {
    en: 'Receive an incoming transfer, recording the quantity received and any damage',
    hi: 'आने वाला ट्रांसफ़र प्राप्त करें, प्राप्त मात्रा और कोई नुक़सान दर्ज करें',
    mr: 'येणारे हस्तांतरण स्वीकारा, मिळालेले प्रमाण आणि नुकसान नोंदवा',
  },
  criticalFields: ['transferId', 'receivedKg', 'damagedKg'],
  codes: () => ({ OP: 1 }),
  preview: async (ctx, input, tx): Promise<Preview> => {
    const t = await findOwnTransfer(tx, ctx, input.transferId);
    const shortage = t.dispatchedG - input.receivedKg - input.damagedKg;
    return {
      title: `Receive ${t.code}`,
      lines: [
        { label: 'Lot', value: t.lot.code ?? t.lot.id },
        { label: 'From', value: t.fromOrg.name },
        { label: 'Dispatched', value: kg(t.dispatchedG) },
        { label: 'Received', value: kg(input.receivedKg) },
        { label: 'Damaged', value: kg(input.damagedKg) },
        { label: 'Shortage', value: shortage >= 0n ? kg(shortage) : '✗ more than dispatched' },
      ],
      effects: [
        'The lot becomes yours, ACTIVE, with the received quantity',
        'The sender is notified',
      ],
    };
  },
  handler: async (ctx, input, tx, codes) => {
    const t = await findOwnTransfer(tx, ctx, input.transferId);
    if (t.toOrgId !== ctx.orgId) {
      throw new AppError('E_FORBIDDEN', {
        message: 'Only the receiving organisation can receive a transfer.',
      });
    }
    const [locked] = await lockLotsForUpdate(tx, [t.lotId]);
    if (!locked) throw new AppError('E_NOT_FOUND');
    if (t.status !== 'DISPATCHED' || locked.status !== 'IN_TRANSIT') {
      throw new AppError('E_CONFLICT_VERSION', {
        message: 'This transfer was already received or cancelled.',
      });
    }
    const r = planReceive(
      {
        id: locked.id,
        qtyG: locked.qty_g,
        status: locked.status,
        holderOrgId: locked.holder_org_id,
        recalledAt: locked.recalled_at,
        materialId: '',
        form: t.lot.form,
      },
      t.dispatchedG,
      input.receivedKg,
      input.damagedKg,
    );

    if (input.evidenceIds.length > 0) {
      const n = await tx.evidence.count({
        where: {
          id: { in: input.evidenceIds },
          linkedType: 'TRANSFER',
          linkedId: t.id,
          orgId: ctx.orgId,
        },
      });
      if (n !== new Set(input.evidenceIds).size) {
        throw new AppError('E_VALIDATION', {
          message: 'Evidence must be uploaded to this transfer first.',
          field: 'evidenceIds',
        });
      }
    }

    const at = now();
    const discrepancy = r.damagedG + r.shortageG > 0n;
    await closeTransfer(tx, t.id, {
      status: discrepancy ? 'RECEIVED_WITH_DISCREPANCY' : 'RECEIVED',
      receivedG: r.receivedG,
      damagedG: r.damagedG,
      shortageG: r.shortageG,
      receivedBy: ctx.user.id,
      receivedAt: at,
      ...(input.conditionNote && {
        conditionNote: t.conditionNote
          ? `${t.conditionNote}\n— on receipt: ${input.conditionNote}`
          : input.conditionNote,
      }),
    });

    // RECEIVE operation (SDD §13.2 step 2): dispatched in → received out + transit losses.
    const op = await tx.operation.create({
      data: {
        id: newId(),
        code: codes.take('OP'),
        type: 'RECEIVE',
        orgId: ctx.orgId,
        performedBy: ctx.user.id,
        performedAt: at,
        params: { transferId: t.id, evidenceIds: input.evidenceIds },
      },
    });
    await tx.operationInput.create({
      data: { operationId: op.id, lotId: t.lotId, qtyG: t.dispatchedG },
    });
    if (r.receivedG > 0n) {
      await tx.operationOutput.create({
        data: { operationId: op.id, lotId: t.lotId, qtyG: r.receivedG },
      });
    }
    if (r.losses.length > 0) {
      await tx.operationLoss.createMany({
        data: r.losses.map((l) => ({
          id: newId(),
          operationId: op.id,
          category: l.category,
          qtyG: l.qtyG,
        })),
      });
    }
    await tx.lot.update({
      where: { id: t.lotId },
      data: {
        holderOrgId: ctx.orgId,
        qtyG: r.receivedG,
        status: r.receivedG === 0n ? 'DEPLETED' : 'ACTIVE',
        rowVersion: { increment: 1 },
      },
    });
    invalidateLineage(tx, [t.lotId]);
    await notify(tx, {
      orgId: t.fromOrgId,
      type: discrepancy ? 'TRANSFER_RECEIVED_WITH_DISCREPANCY' : 'TRANSFER_RECEIVED',
      entityType: 'TRANSFER',
      entityId: t.id,
      payload: {
        code: t.code,
        lotCode: t.lot.code,
        receivedKg: gramsToKgString(r.receivedG),
        damagedKg: gramsToKgString(r.damagedG),
        shortageKg: gramsToKgString(r.shortageG),
        by: t.toOrg.name,
      },
    });
    const fresh = await tx.transfer.findUniqueOrThrow({
      where: { id: t.id },
      include: transferInclude,
    });
    return toTransferDTO(fresh, ctx.orgId);
  },
  audit: (_input, out) =>
    auditTransfer(out, {
      qtyG: out.received.g,
      holder: out.toOrg.id,
      status: out.received.g === '0' ? 'DEPLETED' : 'ACTIVE',
    }),
  copilot: { expose: true },
});
