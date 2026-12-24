'use client';

// The React Flow canvas behind LineageGraph (DS §9.11). Contour pattern + 24 px dot grid; custom
// 224 × 76 nodes (focus: 2 px ink border + lime top bar; flagged: dashed saffron border; recalled:
// saffron top bar) whose text is ≥ 12 px: code + status, the common name and form, holder + qty
// with its unit. Smoothstep edges 1.5 px stone with a mono qty chip (bg-subtle, so dark in the night
// lab); the recall path animates (dash 6 6, 1 s linear, saffron 2 px). Screen 21: the view never
// zooms out below READABLE_ZOOM (text ≥ 11 px on screen); a graph too big for that centres the focus
// and shows the minimap for panning, and with `maxHeight` the frame shrinks to the graph. MI-23: nodes
// fade in from the focus outward. Controls: zoom ± / fit and Upstream · Downstream · Both. A node
// click opens a Sheet with the lot summary.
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
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';

import { useReducedMotion } from '@/components/motion/config';
import { EDGE_GAP_MS, nodeEnterDelays, pathDrawDoneMs } from '@/components/motion/PathDraw';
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
  READABLE_ZOOM,
  edgeId,
  filterTrace,
  fitGraph,
  frameHeight,
  graphBounds,
  layoutTrace,
  type Direction,
  type FitOptions,
  type TraceNode,
} from './lineageLayout';
import { Readout } from './Readout';
import { SpecimenChip } from './SpecimenChip';
import { StatusBadge } from './StatusBadge';

import type { LineageTraceDTO } from '@herbproof/shared';

type LotNodeData = {
  lot: TraceNode;
  focus: boolean;
  vertical: boolean;
  flashAtMs: number | null;
  enterMs: number;
};
type LotNode = Node<LotNodeData, 'lot'>;
type QtyEdgeData = { qtyKg: string | null; recall: boolean; recallIndex: number };
type QtyEdge = Edge<QtyEdgeData, 'qty'>;

const material = (n: TraceNode) =>
  `${n.botanicalName} · ${n.plantPart.toLowerCase()} · ${n.form.toLowerCase()}`;
/** Node line 2 (screen 21): the common name, then the form; botanical name when there is none. */
const shortName = (n: TraceNode) => `${n.commonName ?? n.botanicalName} · ${n.form.toLowerCase()}`;

const FIT: FitOptions = {
  minZoom: READABLE_ZOOM,
  maxZoom: 1.25,
  // Top: the direction control and zoom buttons sit over the canvas.
  pad: { x: 16, top: 56, bottom: 16 },
  // The minimap (160 px + 12 px margin) shows only when the graph pans.
  panRight: 172,
};

function LotNodeView({ data }: NodeProps<LotNode>) {
  const { lot, focus, vertical, flashAtMs, enterMs } = data;
  const recalled = lot.alert === 'RECALLED';
  const flagged = lot.alert === 'UNDER_INVESTIGATION';
  return (
    <div
      data-focus={focus || undefined}
      data-alert={lot.alert}
      data-relation={lot.relation}
      className={cn(
        // Content starts below the 4 px top bar (focus / recalled) and fits 76 px with a 2 px border.
        'node-enter relative flex flex-col justify-start gap-[3px] overflow-hidden rounded-md border bg-bg-card px-[10px] pb-[4px] pt-[8px] shadow-1',
        focus ? 'border-2 border-fg' : flagged ? 'border-dashed border-saffron' : 'border-border',
        // MI-23: impacted lots flash a saffron ring once, after the recall path has drawn.
        flashAtMs !== null && 'ring-flash overflow-visible',
      )}
      style={{
        width: NODE_W,
        height: NODE_H,
        ...({ '--enter-delay': `${String(enterMs)}ms` } as CSSProperties),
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
            className="ml-auto h-[18px] min-w-0 shrink overflow-hidden px-[6px] text-[12px] leading-[16px] [&_svg]:size-[12px]"
          />
        )}
      </div>
      <span
        title={material(lot)}
        className="truncate text-[13px] font-medium leading-[17px] text-fg"
      >
        {shortName(lot)}
      </span>
      <div className="flex min-w-0 items-baseline gap-[6px]">
        <span className="truncate text-[12px] leading-[16px] text-fg-muted">{lot.holderName}</span>
        {lot.qtyKg && (
          <span className="tnum ml-auto shrink-0 font-mono text-[12px] leading-[16px] text-fg">
            {lot.qtyKg} kg
          </span>
        )}
      </div>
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
            className="tnum nodrag nopan pointer-events-none absolute rounded-pill border border-border bg-bg-subtle px-[6px] font-mono text-[12px] leading-[16px] text-fg"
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
  /** The overview minimap (only when the graph needs panning): the full Trace page shows it. */
  minimap?: boolean;
  /** Lowest zoom (fit included). Node text is ≥ 12 px, so the default keeps it ≥ 11 px on screen. */
  minZoom?: number;
  /** The frame shrinks to the graph, up to this height (screen 21); otherwise it fills `className`. */
  maxHeight?: number;
  minHeight?: number;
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
  minZoom = READABLE_ZOOM,
  maxHeight,
  minHeight = 240,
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

  const { nodes, edges, bounds, focusPos } = useMemo(() => {
    const f = filterTrace(trace, direction);
    const pos = layoutTrace(f.nodes, f.edges, vertical ? 'TB' : 'LR');
    const order = new Map(recallPath.map((id, i) => [id, i]));
    const flashAt = pathDrawDoneMs(recallPath.length);
    const enter = nodeEnterDelays(
      trace.focusLotId,
      f.edges,
      recallPath.filter((id) => f.edges.some((e) => edgeId(e) === id)),
    );
    return {
      bounds: graphBounds(pos),
      focusPos: pos.get(trace.focusLotId) ?? null,
      nodes: f.nodes.map<LotNode>((n) => ({
        id: n.lotId,
        type: 'lot',
        position: pos.get(n.lotId) ?? { x: 0, y: 0 },
        data: {
          lot: n,
          focus: n.lotId === trace.focusLotId,
          vertical,
          flashAtMs: impacted?.has(n.lotId) && n.lotId !== trace.focusLotId ? flashAt : null,
          enterMs: enter.get(n.lotId) ?? 0,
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

  // The frame's size: width always; height only when it isn't derived from the graph.
  const frameRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setSize({ w: entry.contentRect.width, h: entry.contentRect.height });
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
    };
  }, []);
  const options = useMemo<FitOptions>(() => ({ ...FIT, minZoom }), [minZoom]);
  const height =
    maxHeight !== undefined && size.w > 0
      ? frameHeight(bounds, size.w, options, { min: minHeight, max: maxHeight })
      : null;
  const fit = useMemo(
    () => fitGraph(bounds, focusPos, { w: size.w, h: height ?? size.h }, options),
    [bounds, focusPos, size.w, size.h, height, options],
  );
  // A new layout or frame size re-places the graph; the user's own pan/zoom is direct.
  useEffect(() => {
    if (size.w > 0) void flow.setViewport({ x: fit.x, y: fit.y, zoom: fit.zoom });
  }, [flow, fit, size.w]);

  return (
    <div
      ref={frameRef}
      role="region"
      aria-label={t('label')}
      data-fits={fit.fits}
      className={cn(
        'relative w-full overflow-hidden bg-bg-canvas',
        maxHeight === undefined && 'h-[480px]',
        !bare && 'rounded-md border border-border',
        className,
      )}
      style={
        height !== null ? { height } : maxHeight !== undefined ? { height: maxHeight } : undefined
      }
    >
      {background ?? <ContourPattern />}
      {size.w > 0 && (
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          defaultViewport={{ x: fit.x, y: fit.y, zoom: fit.zoom }}
          minZoom={Math.min(minZoom, fit.zoom)}
          maxZoom={1.5}
          nodesDraggable={false}
          nodesConnectable={false}
          proOptions={{ hideAttribution: true }}
          onNodeClick={(_, node) => {
            setSelected(node.data.lot);
          }}
          className="!bg-transparent"
        >
          {/* React Flow paints its background #141414 under [data-theme='dark']; ours is the
              night-lab bg-canvas behind the contour lines, so its own layer stays transparent. */}
          <Background
            variant={BackgroundVariant.Dots}
            gap={24}
            size={1.2}
            color="var(--bg-hover)"
            bgColor="transparent"
          />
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
              onClick={() =>
                void flow.setViewport(
                  { x: fit.x, y: fit.y, zoom: fit.zoom },
                  { duration: reduced ? 0 : 400 },
                )
              }
            >
              <Maximize />
            </Button>
          </Panel>
          {minimap && !fit.fits && (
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
      )}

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
