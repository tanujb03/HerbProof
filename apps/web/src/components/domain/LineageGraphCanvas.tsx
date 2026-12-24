'use client';

// The React Flow canvas behind LineageGraph (DS §9.11). Contour pattern + 24 px dot grid; custom
// 220 × 76 nodes (focus: 2 px ink border + lime top bar; flagged: dashed saffron border; recalled:
// saffron top bar); smoothstep edges 1.5 px stone with a mono qty pill; the recall path animates
// (dash 6 6, 1 s linear, saffron 2 px). Controls: zoom ± / fit and Upstream · Downstream · Both;
// minimap 160 × 100 bottom-right. A node click opens a Sheet with the lot summary.
import '@xyflow/react/dist/base.css';

import {
  Background,
  BackgroundVariant,
  BaseEdge,
  EdgeLabelRenderer,
  Handle,
  MiniMap,
  Panel,
  Position,
  ReactFlow,
  ReactFlowProvider,
  getSmoothStepPath,
  useReactFlow,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import { Maximize, Minus, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useMemo, useState, type CSSProperties, type ReactNode } from 'react';

import { useReducedMotion } from '@/components/motion/config';
import { EDGE_GAP_MS, pathDrawDoneMs } from '@/components/motion/PathDraw';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Link } from '@/lib/i18n/navigation';
import { cn } from '@/lib/utils';

import {
  NODE_H,
  NODE_W,
  edgeId,
  filterTrace,
  layoutTrace,
  type Direction,
  type TraceNode,
} from './lineageLayout';
import { Readout } from './Readout';
import { SpecimenChip } from './SpecimenChip';
import { StatusBadge } from './StatusBadge';

import type { LineageTraceDTO } from '@herbproof/shared';

type LotNodeData = { lot: TraceNode; focus: boolean; vertical: boolean; flashAtMs: number | null };
type LotNode = Node<LotNodeData, 'lot'>;
type QtyEdgeData = { qtyKg: string | null; recall: boolean; recallIndex: number };
type QtyEdge = Edge<QtyEdgeData, 'qty'>;

const material = (n: TraceNode) =>
  `${n.botanicalName} · ${n.plantPart.toLowerCase()} · ${n.form.toLowerCase()}`;

function LotNodeView({ data }: NodeProps<LotNode>) {
  const { lot, focus, vertical, flashAtMs } = data;
  const recalled = lot.alert === 'RECALLED';
  const flagged = lot.alert === 'UNDER_INVESTIGATION';
  return (
    <div
      data-focus={focus || undefined}
      data-alert={lot.alert}
      data-relation={lot.relation}
      className={cn(
        // Content starts below the 4 px top bar (focus / recalled) and fits 76 px with a 2 px border.
        'relative flex flex-col justify-start gap-[4px] overflow-hidden rounded-md border bg-bg-card px-[10px] pb-[4px] pt-[8px] shadow-1',
        focus ? 'border-2 border-fg' : flagged ? 'border-dashed border-saffron' : 'border-border',
        // MI-23: impacted lots flash a saffron ring once, after the recall path has drawn.
        flashAtMs !== null && 'ring-flash overflow-visible',
      )}
      style={{
        width: NODE_W,
        height: NODE_H,
        ...(flashAtMs !== null && ({ '--delay': `${String(flashAtMs)}ms` } as CSSProperties)),
      }}
    >
      {(focus || recalled) && (
        <span
          aria-hidden
          className={cn('absolute inset-x-0 top-0 h-[4px]', recalled ? 'bg-saffron' : 'bg-lime')}
        />
      )}
      <Handle
        type="target"
        position={vertical ? Position.Top : Position.Left}
        isConnectable={false}
        className="!opacity-0"
      />
      <div className="flex min-w-0 items-center gap-[6px] overflow-hidden">
        {lot.code ? (
          <SpecimenChip
            code={lot.code}
            alert={lot.alert === 'NONE' ? null : lot.alert}
            href={null}
          />
        ) : null}
        {lot.status && (
          <StatusBadge
            kind="lot"
            value={lot.status}
            className="h-[18px] min-w-0 shrink overflow-hidden px-[6px] text-text-2xs [&_svg]:size-[12px]"
          />
        )}
      </div>
      <div className="flex min-w-0 items-baseline gap-[6px]">
        <span className="truncate text-text-xs leading-[14px] text-fg">{material(lot)}</span>
        {lot.qtyKg && (
          <span className="tnum ml-auto shrink-0 font-mono text-[13px] text-fg">
            {lot.qtyKg} kg
          </span>
        )}
      </div>
      <span className="truncate text-text-xs leading-[14px] text-fg-muted">{lot.holderName}</span>
      <Handle
        type="source"
        position={vertical ? Position.Bottom : Position.Right}
        isConnectable={false}
        className="!opacity-0"
      />
    </div>
  );
}

function QtyEdgeView({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
}: EdgeProps<QtyEdge>) {
  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  });
  const recall = data?.recall ?? false;
  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        className={recall ? 'recall-edge' : undefined}
        style={
          recall
            ? {
                stroke: 'var(--saffron)',
                strokeWidth: 2,
                // The recall path draws in sequence, 120 ms apart, from the focus outward.
                animationDelay: `${String((data?.recallIndex ?? 0) * EDGE_GAP_MS)}ms`,
              }
            : { stroke: 'var(--stone)', strokeWidth: 1.5 }
        }
      />
      {data?.qtyKg && (
        <EdgeLabelRenderer>
          <span
            className="tnum nodrag nopan pointer-events-none absolute rounded-pill bg-cream px-[6px] font-mono text-[11px] leading-[16px] text-ink"
            style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
          >
            {data.qtyKg} kg
          </span>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

const nodeTypes = { lot: LotNodeView };
const edgeTypes = { qty: QtyEdgeView };

export interface LineageGraphCanvasProps {
  trace: LineageTraceDTO;
  direction?: Direction;
  onDirectionChange?: (d: Direction) => void;
  /** Edge ids (`parent->child`) on the recall path, in drawing order; they animate, 120 ms apart. */
  recallPath?: readonly string[];
  /** Lot ids that flash a saffron ring once the recall path has drawn (MI-23). */
  impacted?: ReadonlySet<string>;
  /** Replaces the tiled contour pattern (Trace: seeded contour lines). */
  background?: ReactNode;
  /** The overview minimap: only the full Trace page shows it (screen 09 checklist). */
  minimap?: boolean;
  /** Lowest zoom (fit included). Node text is 11–13 px, so 1 keeps it ≥ 11 px (lot detail). */
  minZoom?: number;
  /** No border/radius: for a graph that sits inside a card (one card level, shell §5). */
  bare?: boolean;
  /** Stack levels top → bottom instead of left → right (lot detail mini graph on phones). */
  vertical?: boolean;
  className?: string;
}

export function LineageGraphCanvas(props: LineageGraphCanvasProps) {
  return (
    <ReactFlowProvider>
      <Inner {...props} />
    </ReactFlowProvider>
  );
}

function Inner({
  trace,
  direction: controlled,
  onDirectionChange,
  recallPath = [],
  impacted,
  background,
  minimap = true,
  minZoom = 0.2,
  bare = false,
  vertical = false,
  className,
}: LineageGraphCanvasProps) {
  const t = useTranslations('lineage');
  const [own, setOwn] = useState<Direction>('BOTH');
  const direction = controlled ?? own;
  const [selected, setSelected] = useState<TraceNode | null>(null);
  const flow = useReactFlow();
  // Screen 21: pan/zoom is direct; only "fit view" eases (400 ms), never under reduced motion.
  const reduced = useReducedMotion();

  const { nodes, edges } = useMemo(() => {
    const f = filterTrace(trace, direction);
    const pos = layoutTrace(f.nodes, f.edges, vertical ? 'TB' : 'LR');
    const order = new Map(recallPath.map((id, i) => [id, i]));
    const flashAt = pathDrawDoneMs(recallPath.length);
    return {
      nodes: f.nodes.map<LotNode>((n) => ({
        id: n.lotId,
        type: 'lot',
        position: pos.get(n.lotId) ?? { x: 0, y: 0 },
        data: {
          lot: n,
          focus: n.lotId === trace.focusLotId,
          vertical,
          flashAtMs: impacted?.has(n.lotId) && n.lotId !== trace.focusLotId ? flashAt : null,
        },
        draggable: false,
        connectable: false,
      })),
      edges: f.edges.map<QtyEdge>((e) => ({
        id: edgeId(e),
        source: e.parentLotId,
        target: e.childLotId,
        type: 'qty',
        data: {
          qtyKg: e.qtyKg,
          recall: order.has(edgeId(e)),
          recallIndex: order.get(edgeId(e)) ?? 0,
        },
      })),
    };
  }, [trace, direction, recallPath, impacted, vertical]);

  const setDirection = (d: Direction) => {
    setOwn(d);
    onDirectionChange?.(d);
  };

  return (
    <div
      role="region"
      aria-label={t('label')}
      className={cn(
        'relative h-[480px] w-full overflow-hidden bg-bg-canvas',
        !bare && 'rounded-md border border-border',
        className,
      )}
    >
      {background ?? <ContourPattern />}
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
        fitViewOptions={{ minZoom }}
        minZoom={minZoom}
        maxZoom={1.5}
        nodesDraggable={false}
        nodesConnectable={false}
        proOptions={{ hideAttribution: true }}
        onNodeClick={(_, node) => {
          setSelected(node.data.lot);
        }}
        className="!bg-transparent"
      >
        <Background variant={BackgroundVariant.Dots} gap={24} size={1.2} color="var(--bg-hover)" />
        <Panel position="top-left" className="flex gap-[6px]">
          <div
            role="group"
            aria-label={t('direction')}
            className="flex rounded-sm border border-border bg-bg-card p-[2px]"
          >
            {(['UP', 'DOWN', 'BOTH'] as const).map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={direction === d}
                onClick={() => {
                  setDirection(d);
                }}
                className={cn(
                  'h-[28px] rounded-xs px-[10px] text-text-xs text-fg-muted',
                  direction === d && 'bg-bg-subtle text-fg',
                )}
              >
                {t(d)}
              </button>
            ))}
          </div>
        </Panel>
        {/* Phones: the direction control spans the top, so zoom sits bottom-left (minimap is bottom-right). */}
        <Panel position={vertical ? 'bottom-left' : 'top-right'} className="flex gap-[4px]">
          <Button
            variant="secondary"
            size="icon"
            aria-label={t('zoomIn')}
            onClick={() => void flow.zoomIn()}
          >
            <Plus />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            aria-label={t('zoomOut')}
            onClick={() => void flow.zoomOut()}
          >
            <Minus />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            aria-label={t('fit')}
            onClick={() => void flow.fitView({ duration: reduced ? 0 : 400 })}
          >
            <Maximize />
          </Button>
        </Panel>
        {minimap && (
          <MiniMap
            ariaLabel={t('minimap')}
            position="bottom-right"
            pannable
            zoomable
            style={{ width: 160, height: 100 }}
            className="!m-[12px] overflow-hidden rounded-sm border border-border !bg-bg-card"
            nodeColor="var(--bg-hover)"
            nodeStrokeColor="var(--border)"
            maskColor="var(--contour)"
          />
        )}
      </ReactFlow>

      <Sheet
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <SheetContent>
          {selected && (
            <>
              <SheetHeader>
                <SheetTitle className="font-mono">{selected.code ?? t('notOwn')}</SheetTitle>
                <SheetDescription>{t('summary')}</SheetDescription>
              </SheetHeader>
              <div className="flex flex-col gap-[16px] px-[16px]">
                <div className="flex flex-wrap gap-[6px]">
                  {selected.status && <StatusBadge kind="lot" value={selected.status} />}
                  {selected.alert !== 'NONE' && <StatusBadge kind="alert" value={selected.alert} />}
                </div>
                <Readout label={t('material')} value={material(selected)} size="sm" />
                <Readout label={t('holder')} value={selected.holderName} size="sm" />
                {selected.qtyKg && (
                  <Readout label={t('quantity')} value={selected.qtyKg} unit="kg" />
                )}
                <Readout label={t('share')} value={selected.contributionShare} unit="%" />
                {selected.code && selected.own && (
                  <Button asChild variant="primary" arrow>
                    <Link href={`/app/lots/${encodeURIComponent(selected.code)}`}>
                      {t('openLot')}
                    </Link>
                  </Button>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

/** DS §2.5 contour lines: a tiled SVG pattern in the --contour token, under the dot grid. */
function ContourPattern() {
  // Per-instance id: two graphs on a page (or two themes) must not share one pattern.
  const patternId = `hp-contour-${useId().replace(/:/g, '')}`;
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 size-full">
      <defs>
        <pattern id={patternId} width="240" height="160" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="var(--contour)" strokeWidth="1">
            <path d="M0 40c40-18 80-18 120 0s80 18 120 0" />
            <path d="M0 80c40-22 80-22 120 0s80 22 120 0" />
            <path d="M0 120c40-14 80-14 120 0s80 14 120 0" />
            <path d="M0 150c40-10 80-10 120 0s80 10 120 0" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}
