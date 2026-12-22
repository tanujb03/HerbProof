'use client';

// MI-26 Skeleton → content (DS §5.3): a 1.2 s shimmer while loading (.skeleton-shimmer); when the data
// arrives the skeleton fades out (120 ms) while the content fades up 4 px, stacked in the same grid
// cell so nothing jumps (give the skeleton the content's box size). Reduced motion → static blocks
// and an instant swap.
import { useEffect, useState, type ReactNode } from 'react';

import { cn } from '@/lib/utils';

import { DUR, useReducedMotion } from './config';
import { useBecameTrue } from './useChange';

export function SkeletonSwap({
  loading,
  skeleton,
  children,
  className,
}: {
  loading: boolean;
  skeleton: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const arrived = useBecameTrue(!loading);
  const [fadedFor, setFadedFor] = useState(0);
  const fading = !reduced && arrived > 0 && fadedFor !== arrived && !loading;

  useEffect(() => {
    if (arrived === 0) return;
    const id = setTimeout(() => {
      setFadedFor(arrived);
    }, DUR[1]);
    return () => {
      clearTimeout(id);
    };
  }, [arrived]);

  return (
    <div className={cn('grid', className)} aria-busy={loading || undefined}>
      {(loading || fading) && (
        <div
          aria-hidden
          className={cn('col-start-1 row-start-1', fading && 'skeleton-out pointer-events-none')}
        >
          {skeleton}
        </div>
      )}
      {!loading && (
        <div
          key={arrived}
          className={cn('col-start-1 row-start-1 min-w-0', !reduced && arrived > 0 && 'content-in')}
        >
          {children}
        </div>
      )}
    </div>
  );
}
