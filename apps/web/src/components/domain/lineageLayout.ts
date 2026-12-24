// Lineage layout (P53, resized in 10a): dagre, rankdir LR, nodesep 20, ranksep 96 (the
// 12 px qty chip fits between ranks at the readable zoom), nodes 224 × 76 (code + status
// badge on one line; four ranks still fit a 1440 px screen at the readable zoom).
// Pure, so tested without a canvas. `fitGraph` places the graph so node text stays readable
// (screen 21: ≥ 11 px at the default zoom). Edge ids are `${parentLotId}->${childLotId}` (the `recallPath` prop uses them).
import { Graph, layout } from '@dagrejs/dagre';

import type { LineageTraceDTO } from '@herbproof/shared';

export const NODE_W = 224;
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
      ? { rankdir, nodesep: 20, ranksep: 96 }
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

/** Node text is at least 12 px, so this zoom keeps it at least 11 px on screen (screen 21). */
export const READABLE_ZOOM = 11 / 12;

export interface Box {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** The layout's bounding box (node boxes included). */
export function graphBounds(positions: ReadonlyMap<string, { x: number; y: number }>): Box {
  const ps = [...positions.values()];
  if (ps.length === 0) return { minX: 0, minY: 0, maxX: NODE_W, maxY: NODE_H };
  return {
    minX: Math.min(...ps.map((p) => p.x)),
    minY: Math.min(...ps.map((p) => p.y)),
    maxX: Math.max(...ps.map((p) => p.x + NODE_W)),
    maxY: Math.max(...ps.map((p) => p.y + NODE_H)),
  };
}

export interface FitOptions {
  /** Never zoom out below this (node text readability). */
  minZoom: number;
  maxZoom: number;
  /** Free space kept around the graph; the top leaves room for the canvas controls. */
  pad: { x: number; top: number; bottom: number };
  /** Extra right-hand room when the graph must pan (the minimap's corner stays clear). */
  panRight?: number;
}

export interface Fit {
  x: number;
  y: number;
  zoom: number;
  /** False when the whole graph can't show at `minZoom`: the focus is centred and the user pans. */
  fits: boolean;
}

/**
 * Screen 21: the largest zoom (≤ maxZoom) that shows the whole graph; if that is below `minZoom`,
 * stay at `minZoom` and centre the focus lot instead.
 */
export function fitGraph(
  b: Box,
  focus: { x: number; y: number } | null,
  frame: { w: number; h: number },
  o: FitOptions,
): Fit {
  const gw = b.maxX - b.minX;
  const gh = b.maxY - b.minY;
  const aw = Math.max(1, frame.w - 2 * o.pad.x);
  const ah = Math.max(1, frame.h - o.pad.top - o.pad.bottom);
  const zoom = Math.min(o.maxZoom, aw / gw, ah / gh);
  if (zoom >= o.minZoom || !focus) {
    const z = Math.max(zoom, o.minZoom);
    return {
      zoom: z,
      x: o.pad.x + (aw - gw * z) / 2 - b.minX * z,
      y: o.pad.top + (ah - gh * z) / 2 - b.minY * z,
      fits: zoom >= o.minZoom,
    };
  }
  const z = o.minZoom;
  // Centre the focus, then slide back so no side shows blank canvas while the other is cut off.
  const clamp = (v: number, lo: number, hi: number) =>
    lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v));
  return {
    zoom: z,
    x: clamp(
      frame.w / 2 - (focus.x + NODE_W / 2) * z,
      frame.w - o.pad.x - (o.panRight ?? 0) - b.maxX * z,
      o.pad.x - b.minX * z,
    ),
    y: clamp(
      o.pad.top + ah / 2 - (focus.y + NODE_H / 2) * z,
      frame.h - o.pad.bottom - b.maxY * z,
      o.pad.top - b.minY * z,
    ),
    fits: false,
  };
}

/**
 * Screen 21: the frame shrinks to the graph — its height is what the graph needs at the zoom the
 * width allows, between `min` and `max`.
 */
export function frameHeight(
  b: Box,
  width: number,
  o: FitOptions,
  limits: { min: number; max: number },
): number {
  const { zoom } = fitGraph(b, null, { w: width, h: limits.max }, o);
  const need = (b.maxY - b.minY) * zoom + o.pad.top + o.pad.bottom;
  return Math.round(Math.min(limits.max, Math.max(limits.min, need)));
}
