// MI-23 Recall path draw (DS §5.3), for the trace graph: edges draw in sequence (stroke-dashoffset
// 100% → 0, 300 ms each, 120 ms apart) from the focus outward; when the path completes, impacted nodes
// flash a saffron ring once. Reduced motion → static dashed edges, no flash.
// <DrawPath index> is an SVG path (index 0 = nearest the focus). <RingFlash count> wraps an impacted
// node and flashes after the whole path (`pathDrawDoneMs(count)`).
import { cn } from '@/lib/utils';

import type { ComponentProps, CSSProperties, ReactNode } from 'react';

export const EDGE_DRAW_MS = 300;
export const EDGE_GAP_MS = 120;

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
