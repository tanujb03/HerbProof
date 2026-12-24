// Applies an operations ledger Plan to the database inside the command's transaction.

import { checkBalance, gramsToKgString, type OperationResultDTO } from '@herbproof/shared';

import { newId, now } from '../../core/clock.js';
import { AppError } from '../../core/errors/AppError.js';
import { lockLotsForUpdate } from '../../db/typed.js';
import { invalidateLineage } from '../lineage/cache.js';

import type { CodeCursor, Ctx } from '../../core/command/types.js';
import type { Tx } from '../../db/tx.js';
import type { LotStatus, OperationType, ProcessStep } from '../../generated/prisma/enums.js';
import type { LotState, Plan } from './ledger.js';

export interface LockedLotState extends LotState {
  code: string | null;
}

/**
 * Lock the lots (sorted, FOR UPDATE), then read their material/form/code. Every lot must exist and
 * be visible to the actor's org as holder; anything else is "not found" (R12: no existence leaks).
 */
export async function lockLots(
  tx: Tx,
  ctx: Ctx,
  ids: string[],
): Promise<Map<string, LockedLotState>> {
  const locked = await lockLotsForUpdate(tx, ids);
  const meta = await tx.lot.findMany({
    where: { id: { in: locked.map((l) => l.id) } },
    select: { id: true, code: true, materialId: true, form: true, originOrgId: true },
  });
  const metaById = new Map(meta.map((m) => [m.id, m]));
  const out = new Map<string, LockedLotState>();
  for (const l of locked) {
    const m = metaById.get(l.id);
    if (!m) continue;
    // A lot the org neither holds nor originated is invisible here (not-found, not "not holder").
    if (l.holder_org_id !== ctx.orgId && m.originOrgId !== ctx.orgId) continue;
    out.set(l.id, {
      id: l.id,
      code: m.code,
      qtyG: l.qty_g,
      status: l.status,
      holderOrgId: l.holder_org_id,
      recalledAt: l.recalled_at,
      materialId: m.materialId,
      form: m.form,
    });
  }
  for (const id of ids) {
    if (!out.has(id))
      throw new AppError('E_NOT_FOUND', { message: 'Lot not found.', details: { lotId: id } });
  }
  return out;
}

export interface ApplyArgs {
  ctx: Ctx;
  /** Codes reserved by the runner before the transaction (ADR-0011). */
  codes: CodeCursor;
  type: OperationType;
  plan: Plan;
  lots: Map<string, LockedLotState>;
  output: { materialId: string; form: LotState['form'] };
  processSteps?: ProcessStep[];
  /** Status of each output lot (DISPOSE: ACTIVE / QUARANTINED / REJECTED); default ACTIVE. */
  outputStatuses?: LotStatus[];
  params?: Record<string, unknown>;
  notes?: string | undefined;
}

/** Write operation, inputs, outputs (new lots), losses, lineage edges and the consumed lots. */
export async function applyPlan(tx: Tx, a: ApplyArgs): Promise<OperationResultDTO> {
  const { ctx, plan } = a;
  const at = now();
  const operation = await tx.operation.create({
    data: {
      id: newId(),
      code: a.codes.take('OP'),
      type: a.type,
      orgId: ctx.orgId,
      performedBy: ctx.user.id,
      performedAt: at,
      processSteps: a.processSteps ?? [],
      params: (a.params ?? undefined) as never,
      notes: a.notes ?? null,
    },
  });

  const outputs: OperationResultDTO['outputs'] = [];
  for (const [index, o] of plan.outputs.entries()) {
    const lot = await tx.lot.create({
      data: {
        id: newId(),
        code: a.codes.take('LOT'),
        holderOrgId: ctx.orgId,
        originOrgId: ctx.orgId,
        materialId: a.output.materialId,
        form: a.output.form as never,
        qtyG: o.qtyG,
        initialQtyG: o.qtyG,
        status: a.outputStatuses?.[index] ?? 'ACTIVE',
        originType: 'DERIVED',
        declaredBy: ctx.user.id,
        submittedAt: at,
      },
    });
    outputs.push({
      lotId: lot.id,
      code: lot.code ?? '',
      form: lot.form,
      qtyG: o.qtyG.toString(),
      qtyKg: gramsToKgString(o.qtyG),
    });
  }

  await tx.operationInput.createMany({
    data: plan.consumed.map((c) => ({ operationId: operation.id, lotId: c.lotId, qtyG: c.qtyG })),
  });
  if (outputs.length > 0) {
    await tx.operationOutput.createMany({
      data: outputs.map((o) => ({
        operationId: operation.id,
        lotId: o.lotId,
        qtyG: BigInt(o.qtyG),
      })),
    });
  }
  if (plan.losses.length > 0) {
    await tx.operationLoss.createMany({
      data: plan.losses.map((l) => ({
        id: newId(),
        operationId: operation.id,
        category: l.category,
        qtyG: l.qtyG,
        note: l.note ?? null,
      })),
    });
  }
  const edges = plan.edges.filter((e) => e.qtyG > 0n);
  if (edges.length > 0) {
    await tx.lineageEdge.createMany({
      data: edges.map((e) => ({
        parentLotId: e.parentLotId,
        childLotId: outputs[e.outputIndex]?.lotId ?? '',
        operationId: operation.id,
        qtyG: e.qtyG,
      })),
    });
  }

  // Consumed inputs: new on-hand quantity; DEPLETED at zero (SDD §13.1 step 6).
  for (const c of plan.consumed) {
    await tx.lot.update({
      where: { id: c.lotId },
      data: {
        qtyG: c.remainingG,
        ...(c.remainingG === 0n && { status: 'DEPLETED' }),
        rowVersion: { increment: 1 },
      },
    });
  }

  invalidateLineage(tx, [...plan.consumed.map((c) => c.lotId), ...outputs.map((o) => o.lotId)]);

  const bal = checkBalance({
    inputs: plan.consumed.map((c) => c.qtyG),
    outputs: plan.outputs.map((o) => o.qtyG),
    losses: plan.losses.map((l) => l.qtyG),
    samples: plan.samplesG > 0n ? [plan.samplesG] : [],
  });
  return {
    operation: {
      id: operation.id,
      code: operation.code,
      type: operation.type,
      performedAt: operation.performedAt.toISOString(),
      processSteps: operation.processSteps,
      losses: plan.losses.map((l) => ({
        category: l.category,
        qtyG: l.qtyG.toString(),
        qtyKg: gramsToKgString(l.qtyG),
        note: l.note ?? null,
      })),
    },
    inputs: plan.consumed.map((c) => ({
      lotId: c.lotId,
      code: a.lots.get(c.lotId)?.code ?? null,
      consumedG: c.qtyG.toString(),
      consumedKg: gramsToKgString(c.qtyG),
      remainingG: c.remainingG.toString(),
      remainingKg: gramsToKgString(c.remainingG),
      depleted: c.remainingG === 0n,
    })),
    outputs,
    balance: {
      inG: bal.inG.toString(),
      outG: bal.outG.toString(),
      lossG: bal.lossG.toString(),
      sampleG: bal.sampleG.toString(),
      diffG: bal.diffG.toString(),
    },
  };
}

/** Audit: the operation, every consumed lot (quantity before/after) and every new lot (R7). */
export function auditOperation(out: OperationResultDTO) {
  return [
    {
      entityType: 'OPERATION',
      entityId: out.operation.id,
      after: { ...out.operation, balance: out.balance },
    },
    ...out.inputs.map((i) => ({
      entityType: 'LOT',
      entityId: i.lotId,
      before: { qtyG: (BigInt(i.remainingG) + BigInt(i.consumedG)).toString() },
      after: { qtyG: i.remainingG, depleted: i.depleted, operation: out.operation.code },
    })),
    ...out.outputs.map((o) => ({
      entityType: 'LOT',
      entityId: o.lotId,
      after: { ...o, operation: out.operation.code },
    })),
  ];
}
