// Skeletons (DS §9.20): bg-subtle blocks with a shimmer moving 1.2 s linear (static under reduced
// motion via the global rule). Shapes mirror the final layouts: table rows, timeline events, cards.
import { cn } from '@/lib/utils';

import type { CSSProperties } from 'react';

export function SkeletonBlock({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <span
      aria-hidden
      className={cn('skeleton-shimmer block rounded-xs bg-bg-subtle', className)}
      style={style}
    />
  );
}

/** Mirrors DataTable: a 36 px header row and 40 px body rows; `widths` are the column widths. */
export function TableSkeleton({
  rows = 6,
  widths = ['30%', '20%', '20%', '15%'],
}: {
  rows?: number;
  widths?: string[];
}) {
  return (
    <div role="status" aria-busy className="overflow-hidden rounded-md border border-border">
      <div className="flex h-[36px] items-center gap-[16px] bg-bg-subtle px-[12px]">
        {widths.map((w, i) => (
          <SkeletonBlock key={i} className="h-[8px] bg-bg-hover" style={{ width: w }} />
        ))}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div
          key={r}
          className="flex h-[40px] items-center gap-[16px] border-t border-divider px-[12px]"
        >
          {widths.map((w, i) => (
            <SkeletonBlock key={i} className="h-[10px]" style={{ width: w }} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Mirrors Timeline: the rail, 8 px nodes, a title line, a meta line and a stamp on the right. */
export function TimelineSkeleton({ events = 4 }: { events?: number }) {
  return (
    <div role="status" aria-busy className="relative pl-[32px]">
      <span aria-hidden className="absolute bottom-0 left-[16px] top-0 w-px bg-border" />
      {Array.from({ length: events }, (_, i) => (
        <div key={i} className="relative flex items-start justify-between gap-[12px] py-[10px]">
          <SkeletonBlock className="absolute -left-[20px] top-[14px] size-[8px] rounded-pill" />
          <div className="flex flex-1 flex-col gap-[6px]">
            <SkeletonBlock className="h-[12px] w-[45%]" />
            <SkeletonBlock className="h-[10px] w-[30%]" />
          </div>
          <SkeletonBlock className="h-[10px] w-[120px]" />
        </div>
      ))}
    </div>
  );
}

/** Mirrors Card: a title line, an aside readout, and `lines` body lines. */
export function CardSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div
      role="status"
      aria-busy
      className="rounded-md border border-border bg-bg-card p-[16px] sm:p-[20px]"
    >
      <div className="mb-[12px] flex justify-between">
        <SkeletonBlock className="h-[16px] w-[40%]" />
        <SkeletonBlock className="h-[16px] w-[64px]" />
      </div>
      {Array.from({ length: lines }, (_, i) => (
        <SkeletonBlock key={i} className="mb-[8px] h-[10px]" style={{ width: `${90 - i * 15}%` }} />
      ))}
    </div>
  );
}
