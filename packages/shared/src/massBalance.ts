// Mass balance (SDD §11 R2): Σ inputs = Σ outputs + Σ losses (+ Σ samples), EXACTLY, in integer grams.
// Shared by the API (operation commands) and the web (MassBalanceBar), so both judge identically.

export interface BalanceInput {
  inputs: readonly bigint[];
  outputs: readonly bigint[];
  losses: readonly bigint[];
  samples?: readonly bigint[];
}

export interface BalanceResult {
  ok: boolean;
  inG: bigint;
  outG: bigint;
  lossG: bigint;
  sampleG: bigint;
  /** inG − (outG + lossG + sampleG): > 0 means unaccounted grams, < 0 means more out than in. */
  diffG: bigint;
}

const sum = (xs: readonly bigint[] = []) => xs.reduce((a, b) => a + b, 0n);

export function checkBalance({
  inputs,
  outputs,
  losses,
  samples = [],
}: BalanceInput): BalanceResult {
  const inG = sum(inputs);
  const outG = sum(outputs);
  const lossG = sum(losses);
  const sampleG = sum(samples);
  const diffG = inG - (outG + lossG + sampleG);
  const nonNegative = [...inputs, ...outputs, ...losses, ...samples].every((g) => g >= 0n);
  return { ok: diffG === 0n && nonNegative, inG, outG, lossG, sampleG, diffG };
}

/**
 * Split `total` grams in proportion to `weights` with the largest-remainder method, so the parts
 * are integers that sum to `total` exactly. Ties go to the earlier index (deterministic).
 */
export function allocateProportionally(total: bigint, weights: readonly bigint[]): bigint[] {
  if (total < 0n) throw new RangeError('total must be ≥ 0');
  if (weights.some((w) => w < 0n)) throw new RangeError('weights must be ≥ 0');
  const weightSum = sum(weights);
  if (weights.length === 0) return [];
  if (weightSum === 0n) throw new RangeError('weights must not all be zero');

  const base = weights.map((w) => (total * w) / weightSum);
  const remainders = weights.map((w, i) => ({ i, r: (total * w) % weightSum }));
  let left = total - sum(base);
  remainders.sort((a, b) => (a.r === b.r ? a.i - b.i : a.r > b.r ? -1 : 1));
  for (const { i } of remainders) {
    if (left === 0n) break;
    base[i] = (base[i] ?? 0n) + 1n;
    left -= 1n;
  }
  return base;
}
