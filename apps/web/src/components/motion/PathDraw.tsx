// MI-23 Recall path draw (DS §5.3), for the trace graph: edges draw in sequence (stroke-dashoffset
// 100% → 0, 300 ms each, 120 ms apart) from the focus outward; when the path completes, impacted nodes
// flash a saffron ring once. Each node fades in (scale .9 → 1) just before its edge: a node the
// recall path reaches appears when the edge to it starts drawing; any other node 40 ms per hop from
// the focus. Reduced motion → static dashed edges, nodes in place, no flash.
// <DrawPath index> is an SVG path (index 0 = nearest the focus). <RingFlash count> wraps an impacted
// node and flashes after the whole path (`pathDrawDoneMs(count)`).
import { cn } from '@/lib/utils';

import type { ComponentProps, CSSProperties, ReactNode } from 'react';

export const EDGE_DRAW_MS = 300;
export const EDGE_GAP_MS = 120;
export const NODE_HOP_MS = 40;

/**
 * MI-23 node entry: ms before each node fades in. `recallEdges` are `parent->child` ids in drawing
 * order (from the focus outward); `edges` are all edges on the graph.
 */
export function nodeEnterDelays(
  focusId: string,
  edges: readonly { parentLotId: string; childLotId: string }[],
  recallEdges: readonly string[],
): Map<string, number> {
  const delay = new Map<string, number>([[focusId, 0]]);
  recallEdges.forEach((id, i) => {
    const [a = '', b = ''] = id.split('->');
    for (const n of delay.has(a) ? [b] : delay.has(b) ? [a] : [a, b])
      if (!delay.has(n)) delay.set(n, i * EDGE_GAP_MS);
  });
  // Everything else: breadth-first hops from the focus over the drawn edges.
  const next = new Map<string, string[]>();
  for (const e of edges) {
    next.set(e.parentLotId, [...(next.get(e.parentLotId) ?? []), e.childLotId]);
    next.set(e.childLotId, [...(next.get(e.childLotId) ?? []), e.parentLotId]);
  }
  const hops = new Map<string, number>([[focusId, 0]]);
  const queue = [focusId];
  while (queue.length > 0) {
    const at = queue.shift() ?? '';
    for (const n of next.get(at) ?? [])
      if (!hops.has(n)) {
        hops.set(n, (hops.get(at) ?? 0) + 1);
        queue.push(n);
      }
  }
  for (const [n, h] of hops) if (!delay.has(n)) delay.set(n, h * NODE_HOP_MS);
  return delay;
}

/** When the last of `edgeCount` edges finishes drawing. */
export function pathDrawDoneMs(edgeCount: number): number {
  return edgeCount <= 0 ? 0 : (edgeCount - 1) * EDGE_GAP_MS + EDGE_DRAW_MS;
}

export function DrawPath({
  index,
  className,
  style,
  ...props
}: ComponentProps<'path'> & { index: number }) {
  return (
    <path
      pathLength={1}
      fill="none"
      className={cn('path-draw', className)}
      style={{ ...style, '--i': index } as CSSProperties}
      {...props}
    />
  );
}

export function RingFlash({
  edgeCount,
  children,
  className,
}: {
  /** Edges in the path; the flash waits for all of them. */
  edgeCount: number;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn('ring-flash inline-flex rounded-md', className)}
      style={{ '--delay': `${pathDrawDoneMs(edgeCount)}ms` } as CSSProperties}
    >
      {children}
    </span>
  );
}
