'use client';

// MI-09 Row hover → preview (DS §5.3).
// `rowHoverClass` on a table row: background → bg-canvas (120 ms) and a 2 px lime inset bar that grows
// from the row's centre (180 ms); rows with data-selected="true" keep the bar. Hover only, no enter
// stagger (DS §5.5).
// <PreviewCrossfade id> wraps the preview rail's content: when `id` changes the content cross-fades
// (opacity + 6 px y, 240 ms) while the rail's frame stays still. Reduced motion → instant swap.
import { cn } from '@/lib/utils';

import { useReducedMotion } from './config';

import type { ReactNode } from 'react';

export const rowHoverClass = 'row-hover';

export function PreviewCrossfade({
  id,
  children,
  className,
}: {
  /** The selected row's id; a new id replays the fade. */
  id: string | null;
  children: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  return (
    <div key={id ?? 'none'} className={cn(!reduced && 'preview-in', className)}>
      {children}
    </div>
  );
}
