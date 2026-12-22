'use client';

// MI-28 Readout leader line (DS §5.3), for HUD tags (showcase) and the lot header: a line draws from
// the anchor dot to the tag (stroke-dashoffset, 300 ms), then the tag scrambles in (MI-01).
// Reduced motion → instant.
import { cn } from '@/lib/utils';

import { Scramble } from './Scramble';

export const LEADER_DRAW_MS = 300;

export function LeaderLine({
  label,
  length = 48,
  className,
}: {
  label: string;
  /** Line length in px. */
  length?: number;
  className?: string;
}) {
  return (
    <span className={cn('inline-flex items-center', className)}>
      <span aria-hidden className="size-[6px] shrink-0 rounded-pill bg-lime" />
      <svg
        aria-hidden
        width={length}
        height={2}
        className="shrink-0 overflow-visible text-fg-muted"
      >
        <line
          className="leader-draw"
          x1={0}
          y1={1}
          x2={length}
          y2={1}
          pathLength={1}
          stroke="currentColor"
          strokeWidth={1}
        />
      </svg>
      <span className="ml-[6px] rounded-sm border border-border bg-bg-card px-[6px] py-[2px] font-mono text-text-2xs uppercase tracking-[0.08em] text-fg">
        <Scramble text={label} delayMs={LEADER_DRAW_MS} />
      </span>
    </span>
  );
}
