// Contribution shares (SDD §12.5, P46): the fraction of a focus lot that came from each related
// lot = Σ over paths of the product of edge fractions, where an edge's fraction is its grams over
// all grams flowing into its child. Exact rational arithmetic on bigint: no floats.
export interface Edge {
  parent: string;
  child: string;
  qtyG: bigint;
}

export interface Fraction {
  n: bigint;
  d: bigint;
}

const gcd = (a: bigint, b: bigint): bigint => {
  let [x, y] = [a < 0n ? -a : a, b < 0n ? -b : b];
  while (y !== 0n) [x, y] = [y, x % y];
  return x;
};
const norm = ({ n, d }: Fraction): Fraction => {
  if (n === 0n) return { n: 0n, d: 1n };
  const g = gcd(n, d);
  return { n: n / g, d: d / g };
};
const add = (a: Fraction, b: Fraction): Fraction =>
  norm({ n: a.n * b.d + b.n * a.d, d: a.d * b.d });
const mul = (a: Fraction, b: Fraction): Fraction => norm({ n: a.n * b.n, d: a.d * b.d });

/** "12.3": percent with one decimal, rounded half up. */
export function toPercent(f: Fraction): string {
  const tenths = (f.n * 1000n * 2n + f.d) / (2n * f.d);
  return `${(tenths / 10n).toString()}.${(tenths % 10n).toString()}`;
}

/**
 * Upstream shares: for every ancestor A of `focus` (given the closed set of edges above it), the
 * fraction of `focus` that came from A. `focus` itself has share 1.
 */
export function upstreamShares(focus: string, edges: readonly Edge[]): Map<string, Fraction> {
  const intoChild = new Map<string, bigint>();
  const parentsOf = new Map<string, Edge[]>();
  for (const e of edges) {
    intoChild.set(e.child, (intoChild.get(e.child) ?? 0n) + e.qtyG);
    parentsOf.set(e.child, [...(parentsOf.get(e.child) ?? []), e]);
  }
  const share = new Map<string, Fraction>([[focus, { n: 1n, d: 1n }]]);
  // Process lots in topological order from the focus upward (Kahn on the reversed graph).
  const pendingChildren = new Map<string, number>();
  for (const e of edges) pendingChildren.set(e.parent, (pendingChildren.get(e.parent) ?? 0) + 1);
  const ready = [focus];
  while (ready.length > 0) {
    const lot = ready.pop() as string;
    const own = share.get(lot) ?? { n: 0n, d: 1n };
    const total = intoChild.get(lot) ?? 0n;
    for (const e of parentsOf.get(lot) ?? []) {
      if (total > 0n)
        share.set(
          e.parent,
          add(share.get(e.parent) ?? { n: 0n, d: 1n }, mul(own, { n: e.qtyG, d: total })),
        );
      const left = (pendingChildren.get(e.parent) ?? 1) - 1;
      pendingChildren.set(e.parent, left);
      if (left === 0) ready.push(e.parent);
    }
  }
  return share;
}
