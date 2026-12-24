// Lineage layout (P53): dagre, rankdir LR, nodesep 24, ranksep 80, nodes 220 × 76. Pure, so tested
// without a canvas. Edge ids are `${parentLotId}->${childLotId}` (the `recallPath` prop uses them).
import { Graph, layout } from '@dagrejs/dagre';

import type { LineageTraceDTO } from '@herbproof/shared';

export const NODE_W = 220;
export const NODE_H = 76;

export type Direction = 'UP' | 'DOWN' | 'BOTH';
export type TraceNode = LineageTraceDTO['nodes'][number];
export type TraceEdge = LineageTraceDTO['edges'][number];

export const edgeId = (e: Pick<TraceEdge, 'parentLotId' | 'childLotId'>) =>
  `${e.parentLotId}->${e.childLotId}`;

/** Keep the focus plus upstream (level ≤ 0), downstream (level ≥ 0) or both (sisters: both only). */
export function filterTrace(trace: LineageTraceDTO, direction: Direction) {
  const keep = (n: TraceNode) =>
    direction === 'BOTH' ||
    (n.relation !== 'SISTER' && (direction === 'UP' ? n.level <= 0 : n.level >= 0));
  const nodes = trace.nodes.filter(keep);
  const ids = new Set(nodes.map((n) => n.lotId));
  const edges = trace.edges.filter((e) => ids.has(e.parentLotId) && ids.has(e.childLotId));
  return { nodes, edges };
}

/** `TB` stacks the levels vertically (narrow screens: the graph can't be wider than the phone). */
export function layoutTrace(
  nodes: readonly TraceNode[],
  edges: readonly TraceEdge[],
  rankdir: 'LR' | 'TB' = 'LR',
) {
  const g = new Graph();
  g.setGraph(
    rankdir === 'LR'
      ? { rankdir, nodesep: 24, ranksep: 80 }
      : { rankdir, nodesep: 16, ranksep: 48 },
  );
  g.setDefaultEdgeLabel(() => ({}));
  for (const n of nodes) g.setNode(n.lotId, { width: NODE_W, height: NODE_H });
  for (const e of edges) g.setEdge(e.parentLotId, e.childLotId);
  layout(g);
  const positions = new Map<string, { x: number; y: number }>();
  for (const n of nodes) {
    const p = g.node(n.lotId) as { x: number; y: number } | undefined;
    positions.set(n.lotId, { x: (p?.x ?? 0) - NODE_W / 2, y: (p?.y ?? 0) - NODE_H / 2 });
  }
  return positions;
}
