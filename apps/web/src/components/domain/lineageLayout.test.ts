import { describe, expect, it } from 'vitest';

import { must } from '@/test/must';

import { NODE_W, edgeId, filterTrace, layoutTrace } from './lineageLayout';

import type { LineageTraceDTO } from '@herbproof/shared';

const node = (lotId: string, level: number) => ({
  lotId,
  code: lotId.toUpperCase(),
  botanicalName: 'Withania somnifera',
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

  it('lays out left → right with ranksep 80 between 220 px nodes', () => {
    const pos = layoutTrace(trace.nodes, trace.edges);
    const u = must(pos.get('u'));
    const f = must(pos.get('f'));
    const d = must(pos.get('d'));
    expect(u.x).toBeLessThan(f.x);
    expect(f.x).toBeLessThan(d.x);
    expect(f.x - u.x).toBe(NODE_W + 80);
  });
});
