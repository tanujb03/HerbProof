// Contribution shares (SDD §12.5): the fraction of a focus lot that came from each related lot =
// Σ over paths of the product of edge fractions (an edge's grams over all grams flowing into its
// child). Integer fixed point with 18 decimals (bigint, no floats): exact rationals were tried and
// their denominators grow to thousands of digits on large DAGs; the error here is < 1e-15 of a
// percent, far below the 0.1 % shown.
export interface Edge {
  parent: string;
  child: string;
  qtyG: bigint;
}

/** 1.0 in fixed point. */
export const ONE = 10n ** 18n;

/** "12.3": percent with one decimal, rounded half up. */
export function toPercent(share: bigint): string {
  const tenths = (share * 2000n + ONE) / (2n * ONE);
  return `${(tenths / 10n).toString()}.${(tenths % 10n).toString()}`;
}

/** Upstream: for every ancestor A of `focus` (closed set of edges above it), the share of `focus` from A. */
export function upstreamShares(focus: string, edges: readonly Edge[]): Map<string, bigint> {
  const intoChild = new Map<string, bigint>();
  const parentsOf = new Map<string, Edge[]>();
  const pendingChildren = new Map<string, number>();
  for (const e of edges) {
    intoChild.set(e.child, (intoChild.get(e.child) ?? 0n) + e.qtyG);
    (parentsOf.get(e.child) ?? parentsOf.set(e.child, []).get(e.child))?.push(e);
    pendingChildren.set(e.parent, (pendingChildren.get(e.parent) ?? 0) + 1);
  }
  const share = new Map<string, bigint>([[focus, ONE]]);
  // Kahn's order on the reversed graph: a lot is processed once all its children in the set are.
  const ready = [focus];
  while (ready.length > 0) {
    const lot = ready.pop() as string;
    const own = share.get(lot) ?? 0n;
    const total = intoChild.get(lot) ?? 0n;
    for (const e of parentsOf.get(lot) ?? []) {
      if (total > 0n) share.set(e.parent, (share.get(e.parent) ?? 0n) + (own * e.qtyG) / total);
      const left = (pendingChildren.get(e.parent) ?? 1) - 1;
      pendingChildren.set(e.parent, left);
      if (left === 0) ready.push(e.parent);
    }
  }
  return share;
}

/**
 * Downstream: for every descendant D of `focus`, the share of D that came from `focus`. `inflow`
 * holds, per child, the grams flowing into it from ALL its parents (also those outside the set).
 */
export function downstreamShares(
  focus: string,
  edges: readonly Edge[],
  inflow: ReadonlyMap<string, bigint>,
): Map<string, bigint> {
  const childrenOf = new Map<string, Edge[]>();
  const pendingParents = new Map<string, number>();
  for (const e of edges) {
    (childrenOf.get(e.parent) ?? childrenOf.set(e.parent, []).get(e.parent))?.push(e);
    pendingParents.set(e.child, (pendingParents.get(e.child) ?? 0) + 1);
  }
  const share = new Map<string, bigint>([[focus, ONE]]);
  const ready = [focus];
  while (ready.length > 0) {
    const lot = ready.pop() as string;
    const own = share.get(lot) ?? 0n;
    for (const e of childrenOf.get(lot) ?? []) {
      const total = inflow.get(e.child) ?? 0n;
      if (total > 0n) share.set(e.child, (share.get(e.child) ?? 0n) + (own * e.qtyG) / total);
      const left = (pendingParents.get(e.child) ?? 1) - 1;
      pendingParents.set(e.child, left);
      if (left === 0) ready.push(e.child);
    }
  }
  return share;
}

/**
 * Like downstreamShares, from several seeds at once (each seed = ONE): for every lot reachable
 * through `edges`, the share of it that came from any seed. Linear, so it equals the sum of one
 * downstreamShares per seed, in one pass. Lots are processed once all their in-set parents are.
 */
export function downstreamSharesFrom(
  seeds: readonly string[],
  edges: readonly Edge[],
  inflow: ReadonlyMap<string, bigint>,
): Map<string, bigint> {
  const childrenOf = new Map<string, Edge[]>();
  const pendingParents = new Map<string, number>();
  for (const e of edges) {
    (childrenOf.get(e.parent) ?? childrenOf.set(e.parent, []).get(e.parent))?.push(e);
    pendingParents.set(e.child, (pendingParents.get(e.child) ?? 0) + 1);
  }
  const share = new Map<string, bigint>(seeds.map((s) => [s, ONE]));
  const ready = seeds.filter((s) => !pendingParents.has(s));
  while (ready.length > 0) {
    const lot = ready.pop() as string;
    const own = share.get(lot) ?? 0n;
    for (const e of childrenOf.get(lot) ?? []) {
      const total = inflow.get(e.child) ?? 0n;
      if (total > 0n) share.set(e.child, (share.get(e.child) ?? 0n) + (own * e.qtyG) / total);
      const left = (pendingParents.get(e.child) ?? 1) - 1;
      pendingParents.set(e.child, left);
      if (left === 0) ready.push(e.child);
    }
  }
  return share;
}
