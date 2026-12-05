// The quantity rules of every operation, as pure functions over lot states (SDD §11 R1, R2, R5, R6;
// §13). Commands run these on row-locked lots and persist the result; the property test runs them
// on random sequences. Nothing here mutates its input: a plan is returned or an AppError thrown.
import {
  allocateProportionally,
  checkBalance,
  type LossCategory,
  type LotStatus,
} from '@herbproof/shared';

import { AppError } from '../../core/errors/AppError.js';

export interface LotState {
  id: string;
  qtyG: bigint;
  status: LotStatus;
  holderOrgId: string;
  recalledAt: Date | null;
  materialId: string;
  form: string;
}

export interface Loss {
  category: LossCategory;
  qtyG: bigint;
  note?: string;
}

/** R6: only ACTIVE, non-recalled lots can be inputs, dispatched or sampled. */
export function assertUsableLot(
  lot: Pick<LotState, 'status' | 'recalledAt'> & { code?: string | null; id: string },
): void {
  if (lot.status !== 'ACTIVE' || lot.recalledAt !== null) {
    throw new AppError('E_LOT_NOT_USABLE', {
      message: `Lot ${lot.code ?? lot.id} can't be used (${lot.recalledAt ? 'recalled' : lot.status}).`,
      details: { lotId: lot.id, status: lot.status, recalled: lot.recalledAt !== null },
    });
  }
}

/** R1: the actor's org must hold the lot. */
export function assertHeldBy(lot: Pick<LotState, 'holderOrgId' | 'id'>, orgId: string): void {
  if (lot.holderOrgId !== orgId) throw new AppError('E_NOT_HOLDER', { details: { lotId: lot.id } });
}

/** R1: never take more than the lot has (and never nothing). */
export function assertTakeable(lot: Pick<LotState, 'qtyG' | 'id'>, takeG: bigint): void {
  if (takeG <= 0n)
    throw new AppError('E_VALIDATION', { message: 'Quantities must be more than zero.' });
  if (takeG > lot.qtyG) {
    throw new AppError('E_QTY_EXCEEDS_AVAILABLE', {
      details: { lotId: lot.id, availableG: lot.qtyG.toString(), requestedG: takeG.toString() },
    });
  }
}

function assertDistinct(ids: string[]): void {
  if (new Set(ids).size !== ids.length)
    throw new AppError('E_VALIDATION', { message: 'Each lot may appear only once.' });
}

const PROCESS_LOSSES: readonly LossCategory[] = [
  'MOISTURE',
  'FOREIGN_MATTER',
  'DUST',
  'SPILLAGE',
  'OTHER',
];

/** Every plan: what is consumed from which lot, what is produced, and the lineage edges. */
export interface Plan {
  consumed: { lotId: string; qtyG: bigint; remainingG: bigint }[];
  outputs: { qtyG: bigint }[];
  losses: Loss[];
  samplesG: bigint;
  /** parent lot → output index, with the grams attributed to that edge. */
  edges: { parentLotId: string; outputIndex: number; qtyG: bigint }[];
}

function assertBalanced(plan: Plan): void {
  const bal = checkBalance({
    inputs: plan.consumed.map((c) => c.qtyG),
    outputs: plan.outputs.map((o) => o.qtyG),
    losses: plan.losses.map((l) => l.qtyG),
    samples: plan.samplesG > 0n ? [plan.samplesG] : [],
  });
  if (!bal.ok) {
    throw new AppError('E_MASS_BALANCE', {
      message: `Inputs must equal outputs plus losses exactly (difference ${bal.diffG.toString()} g).`,
      details: {
        diffG: bal.diffG.toString(),
        inG: bal.inG.toString(),
        outG: bal.outG.toString(),
        lossG: bal.lossG.toString(),
      },
    });
  }
}

/** Merge: ≥ 2 whole lots of the same material and form → one lot. */
export function planMerge(orgId: string, inputs: LotState[]): Plan {
  if (inputs.length < 2)
    throw new AppError('E_VALIDATION', { message: 'A merge needs at least two lots.' });
  assertDistinct(inputs.map((l) => l.id));
  for (const lot of inputs) {
    assertHeldBy(lot, orgId);
    assertUsableLot(lot);
    assertTakeable(lot, lot.qtyG);
  }
  const [first] = inputs;
  if (!first || inputs.some((l) => l.materialId !== first.materialId || l.form !== first.form)) {
    throw new AppError('E_VALIDATION', {
      message: 'Only lots of the same material and form can be merged.',
    });
  }
  const total = inputs.reduce((a, l) => a + l.qtyG, 0n);
  const plan: Plan = {
    consumed: inputs.map((l) => ({ lotId: l.id, qtyG: l.qtyG, remainingG: 0n })),
    outputs: [{ qtyG: total }],
    losses: [],
    samplesG: 0n,
    edges: inputs.map((l) => ({ parentLotId: l.id, outputIndex: 0, qtyG: l.qtyG })),
  };
  assertBalanced(plan);
  return plan;
}

/** Split: one lot → ≥ 1 new lots; the remainder stays in the input. */
export function planSplit(orgId: string, input: LotState, outputsG: bigint[]): Plan {
  if (outputsG.length < 1)
    throw new AppError('E_VALIDATION', { message: 'A split needs at least one output.' });
  assertHeldBy(input, orgId);
  assertUsableLot(input);
  if (outputsG.some((g) => g <= 0n))
    throw new AppError('E_VALIDATION', { message: 'Quantities must be more than zero.' });
  const taken = outputsG.reduce((a, g) => a + g, 0n);
  assertTakeable(input, taken);
  const plan: Plan = {
    consumed: [{ lotId: input.id, qtyG: taken, remainingG: input.qtyG - taken }],
    outputs: outputsG.map((qtyG) => ({ qtyG })),
    losses: [],
    samplesG: 0n,
    edges: outputsG.map((qtyG, i) => ({ parentLotId: input.id, outputIndex: i, qtyG })),
  };
  assertBalanced(plan);
  return plan;
}

/**
 * Process (dry, grind…): inputs (whole or partial) → one output + categorised losses, exactly (R2).
 * Edges attribute the output to inputs in proportion to what each contributed (largest remainder).
 */
export function planProcess(
  orgId: string,
  inputs: { lot: LotState; takeG: bigint }[],
  outputG: bigint,
  losses: Loss[],
): Plan {
  if (inputs.length < 1)
    throw new AppError('E_VALIDATION', { message: 'A process needs at least one input.' });
  assertDistinct(inputs.map((i) => i.lot.id));
  for (const { lot, takeG } of inputs) {
    assertHeldBy(lot, orgId);
    assertUsableLot(lot);
    assertTakeable(lot, takeG);
  }
  if (outputG <= 0n)
    throw new AppError('E_VALIDATION', { message: 'The output must be more than zero.' });
  for (const l of losses) {
    if (!PROCESS_LOSSES.includes(l.category)) {
      throw new AppError('E_VALIDATION', { message: `${l.category} is not a processing loss.` });
    }
    if (l.qtyG <= 0n)
      throw new AppError('E_VALIDATION', { message: 'Losses must be more than zero.' });
  }
  const shares = allocateProportionally(
    outputG,
    inputs.map((i) => i.takeG),
  );
  const plan: Plan = {
    consumed: inputs.map(({ lot, takeG }) => ({
      lotId: lot.id,
      qtyG: takeG,
      remainingG: lot.qtyG - takeG,
    })),
    outputs: [{ qtyG: outputG }],
    losses,
    samplesG: 0n,
    edges: inputs.map(({ lot }, i) => ({
      parentLotId: lot.id,
      outputIndex: 0,
      qtyG: shares[i] ?? 0n,
    })),
  };
  assertBalanced(plan);
  return plan;
}

/** Sample: take grams out of a lot into a sample (they leave the lot, counted as samples). */
export function planSample(orgId: string, lot: LotState, takeG: bigint): Plan {
  assertHeldBy(lot, orgId);
  assertUsableLot(lot);
  assertTakeable(lot, takeG);
  const plan: Plan = {
    consumed: [{ lotId: lot.id, qtyG: takeG, remainingG: lot.qtyG - takeG }],
    outputs: [],
    losses: [],
    samplesG: takeG,
    edges: [],
  };
  assertBalanced(plan);
  return plan;
}

/** Dispatch moves the whole lot (SDD §9.2 transfer); quantities don't change. */
export function assertDispatchable(orgId: string, lot: LotState): void {
  assertHeldBy(lot, orgId);
  assertUsableLot(lot);
  if (lot.qtyG <= 0n)
    throw new AppError('E_LOT_NOT_USABLE', { message: 'An empty lot cannot be dispatched.' });
}

/** Receive (SDD §13.2): received + damaged ≤ dispatched; shortage = the rest; the lot keeps `received`. */
export function planReceive(
  lot: LotState,
  dispatchedG: bigint,
  receivedG: bigint,
  damagedG: bigint,
) {
  if (lot.status !== 'IN_TRANSIT')
    throw new AppError('E_LOT_NOT_USABLE', { message: 'The lot is not in transit.' });
  if (receivedG < 0n || damagedG < 0n)
    throw new AppError('E_VALIDATION', { message: 'Quantities cannot be negative.' });
  if (receivedG + damagedG > dispatchedG) {
    throw new AppError('E_QTY_EXCEEDS_AVAILABLE', {
      message: 'Received plus damaged exceeds what was dispatched.',
    });
  }
  const shortageG = dispatchedG - receivedG - damagedG;
  const losses: Loss[] = [];
  if (damagedG > 0n) losses.push({ category: 'TRANSIT_DAMAGE', qtyG: damagedG });
  if (shortageG > 0n) losses.push({ category: 'TRANSIT_SHORTAGE', qtyG: shortageG });
  const bal = checkBalance({
    inputs: [dispatchedG],
    outputs: [receivedG],
    losses: losses.map((l) => l.qtyG),
  });
  if (!bal.ok) throw new AppError('E_MASS_BALANCE', { details: { diffG: bal.diffG.toString() } });
  return { receivedG, damagedG, shortageG, losses };
}

/** Dispose (QA decision, SDD §13.3): the reviewed quantity splits into child lots by kind (R5). */
export function planDispose(
  orgId: string,
  lot: LotState,
  underReviewG: bigint,
  allocationsG: bigint[],
): Plan {
  assertHeldBy(lot, orgId);
  if (allocationsG.length < 1 || allocationsG.some((g) => g <= 0n)) {
    throw new AppError('E_DISPOSITION_SUM', { message: 'Each allocation must be more than zero.' });
  }
  const sum = allocationsG.reduce((a, g) => a + g, 0n);
  if (sum !== underReviewG) {
    throw new AppError('E_DISPOSITION_SUM', {
      details: { sumG: sum.toString(), underReviewG: underReviewG.toString() },
    });
  }
  assertTakeable(lot, underReviewG);
  const plan: Plan = {
    consumed: [{ lotId: lot.id, qtyG: underReviewG, remainingG: lot.qtyG - underReviewG }],
    outputs: allocationsG.map((qtyG) => ({ qtyG })),
    losses: [],
    samplesG: 0n,
    edges: allocationsG.map((qtyG, i) => ({ parentLotId: lot.id, outputIndex: i, qtyG })),
  };
  assertBalanced(plan);
  return plan;
}
