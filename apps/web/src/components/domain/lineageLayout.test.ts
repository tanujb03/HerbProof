import { describe, expect, it } from 'vitest';

import { nodeEnterDelays } from '@/components/motion/PathDraw';
import { must } from '@/test/must';

import {
  NODE_H,
  NODE_W,
  READABLE_ZOOM,
  edgeId,
  filterTrace,
  fitGraph,
  frameHeight,
  graphBounds,
  layoutTrace,
} from './lineageLayout';

import type { LineageTraceDTO } from '@herbproof/shared';

const node = (lotId: string, level: number) => ({
  lotId,
  code: lotId.toUpperCase(),
  botanicalName: 'Withania somnifera',
  commonName: 'Ashwagandha',
  plantPart: 'ROOT' as const,
  form: 'POWDER' as const,
  holderName: 'Org',
  own: true,
  status: 'ACTIVE' as const,
  qtyKg: '10.000',
  alert: 'NONE' as const,
  level,
  relation: level < 0 ? 'UP' : level > 0 ? 'DOWN' : 'FOCUS',
  contributionShare: '100',
});

const trace = {
  focusLotId: 'f',
  nodes: [node('u', -1), node('f', 0), node('d', 1)],
  edges: [
    { parentLotId: 'u', childLotId: 'f', qtyKg: '10.000' },
    { parentLotId: 'f', childLotId: 'd', qtyKg: '5.000' },
  ],
  truncated: false,
} as unknown as LineageTraceDTO;

describe('lineage layout', () => {
  it('filters by direction, always keeping the focus', () => {
    expect(filterTrace(trace, 'UP').nodes.map((n) => n.lotId)).toEqual(['u', 'f']);
    expect(filterTrace(trace, 'DOWN').edges.map(edgeId)).toEqual(['f->d']);
    expect(filterTrace(trace, 'BOTH').nodes).toHaveLength(3);
  });

  it('shows sister lots (IMPACT scope) only in Both', () => {
    const withSister = {
      ...trace,
      nodes: [...trace.nodes, { ...node('s', 0), relation: 'SISTER' }],
      edges: [...trace.edges, { parentLotId: 'u', childLotId: 's', qtyKg: null }],
    } as unknown as LineageTraceDTO;
    expect(filterTrace(withSister, 'UP').nodes.map((n) => n.lotId)).toEqual(['u', 'f']);
    expect(filterTrace(withSister, 'DOWN').nodes.map((n) => n.lotId)).toEqual(['f', 'd']);
    expect(filterTrace(withSister, 'BOTH').edges.map(edgeId)).toContain('u->s');
  });

  it('lays out left → right with ranksep 96 between 224 px nodes', () => {
    const pos = layoutTrace(trace.nodes, trace.edges);
    const u = must(pos.get('u'));
    const f = must(pos.get('f'));
    const d = must(pos.get('d'));
    expect(u.x).toBeLessThan(f.x);
    expect(f.x).toBeLessThan(d.x);
    expect(f.x - u.x).toBe(NODE_W + 96);
  });
});

describe('fitGraph (screen 21: node text ≥ 11 px at the default zoom)', () => {
  const opts = { minZoom: READABLE_ZOOM, maxZoom: 1.25, pad: { x: 16, top: 56, bottom: 16 } };
  // Five ranks (the PWD-01A trace): 5 × 224 + 4 × 96 px wide, 3 rows high.
  const wide = { minX: 0, minY: 0, maxX: 5 * NODE_W + 4 * 96, maxY: 3 * NODE_H + 2 * 20 };

  it('never zooms below the readable zoom: node text (≥ 12 px) stays ≥ 11 px on screen', () => {
    expect(12 * READABLE_ZOOM).toBeGreaterThanOrEqual(11);
    const fit = fitGraph(wide, { x: 512, y: 96 }, { w: 1100, h: 520 }, opts);
    expect(fit.zoom).toBeGreaterThanOrEqual(READABLE_ZOOM);
  });

  it('a graph too big for the frame centres the focus lot instead (the user pans)', () => {
    const focus = { x: 512, y: 96 };
    const fit = fitGraph(wide, focus, { w: 900, h: 520 }, opts);
    expect(fit.fits).toBe(false);
    expect(fit.zoom).toBe(READABLE_ZOOM);
    const cx = fit.x + (focus.x + NODE_W / 2) * fit.zoom;
    expect(cx).toBeCloseTo(450, 5);
  });

  it('a lot near the end is centred only as far as the graph reaches: no blank side', () => {
    const fit = fitGraph(wide, { x: 4 * (NODE_W + 96), y: 96 }, { w: 900, h: 520 }, opts);
    // The graph's right edge sits on the frame's right padding.
    expect(fit.x + wide.maxX * fit.zoom).toBeCloseTo(900 - 16, 5);
    // With room kept for the minimap, it ends left of it.
    const clear = fitGraph(
      wide,
      { x: 4 * (NODE_W + 96), y: 96 },
      { w: 900, h: 520 },
      { ...opts, panRight: 172 },
    );
    expect(clear.x + wide.maxX * clear.zoom).toBeCloseTo(900 - 16 - 172, 5);
  });

  it('a four-rank trace fits a 1440 px screen (graph frame ≈ 1120 px) at the readable zoom', () => {
    const four = { minX: 0, minY: 0, maxX: 4 * NODE_W + 3 * 96, maxY: 2 * NODE_H + 20 };
    expect(fitGraph(four, { x: 0, y: 0 }, { w: 1120, h: 520 }, opts).fits).toBe(true);
  });

  it('the qty chip (≈ 80 px) fits between ranks at the readable zoom', () => {
    expect(96 * READABLE_ZOOM).toBeGreaterThanOrEqual(80);
  });

  it('a graph that fits is centred whole, at most 1.25×', () => {
    const small = { minX: 0, minY: 0, maxX: 2 * NODE_W + 96, maxY: NODE_H };
    const fit = fitGraph(small, { x: 0, y: 0 }, { w: 1200, h: 520 }, opts);
    expect(fit).toMatchObject({ fits: true, zoom: 1.25 });
    expect(fit.x + ((2 * NODE_W + 96) * 1.25) / 2).toBeCloseTo(600, 5);
  });

  it('the frame shrinks to the graph, so the graph fills ≥ 70 % of it', () => {
    const h = frameHeight(wide, 1600, opts, { min: 240, max: 520 });
    const fit = fitGraph(wide, { x: 0, y: 0 }, { w: 1600, h }, opts);
    expect(h).toBeLessThan(520);
    expect(((wide.maxY - wide.minY) * fit.zoom) / h).toBeGreaterThanOrEqual(0.7);
    // A tall graph keeps the full frame.
    const tall = { minX: 0, minY: 0, maxX: 200, maxY: 2000 };
    expect(frameHeight(tall, 390, opts, { min: 240, max: 480 })).toBe(480);
  });

  it('bounds cover every node box', () => {
    const b = graphBounds(layoutTrace(trace.nodes, trace.edges));
    expect(b.maxX - b.minX).toBe(3 * NODE_W + 2 * 96);
    expect(b.maxY - b.minY).toBe(NODE_H);
  });
});

describe('MI-23 node entry', () => {
  const edges = [
    { parentLotId: 'a', childLotId: 'f' },
    { parentLotId: 'b', childLotId: 'a' },
    { parentLotId: 'a', childLotId: 's' },
    { parentLotId: 'f', childLotId: 'd' },
  ];

  it('the focus first; a recall-path node when its edge starts drawing; others 40 ms per hop', () => {
    const d = nodeEnterDelays('f', edges, ['a->f', 'b->a', 'a->s']);
    expect(d.get('f')).toBe(0);
    expect(d.get('a')).toBe(0);
    expect(d.get('b')).toBe(120);
    expect(d.get('s')).toBe(240);
    expect(d.get('d')).toBe(40);
  });
});
