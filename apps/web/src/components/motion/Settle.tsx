'use client';

// MI-12 Mass-balance settle (DS §5.3). Segments resize by clip-path (`balanceSegmentClip`, 240 ms;
// clip-path instead of scale so loss hatches never stretch). When the bar becomes BALANCED: the pill
// flips in (rotateX 90° → 0, 240 ms), a lime sheen sweeps the bar once (500 ms) and a soft tick plays
// if sound is on. Never on load. Reduced motion → instant + the label.
import { useEffect, type ReactNode } from 'react';

import { useReducedMotion } from './config';
import { soundTick } from './sound';
import { useBecameTrue } from './useChange';

/** Clip a full-width segment to [startPct, endPct] of the bar. */
export function balanceSegmentClip(startPct: number, endPct: number): string {
  const r = Math.max(0, 100 - endPct);
  return `inset(0 ${r.toFixed(3)}% 0 ${Math.max(0, startPct).toFixed(3)}%)`;
}

/** Returns a counter that bumps each time `balanced` becomes true (0 until then). */
export function useSettle(balanced: boolean): number {
  const reduced = useReducedMotion();
  const settled = useBecameTrue(balanced);
  useEffect(() => {
    if (settled > 0) soundTick();
  }, [settled]);
  return reduced ? 0 : settled;
}

/** The sheen overlay; place inside the (relative, overflow-hidden) bar. */
export function SettleSheen({ play }: { play: number }) {
  if (play === 0) return null;
  return <span key={play} aria-hidden data-testid="settle-sheen" className="settle-sheen" />;
}

/** Wraps the status pill; replays the flip on each settle. */
export function SettleFlip({ play, children }: { play: number; children: ReactNode }) {
  if (play === 0) return <>{children}</>;
  return (
    <span key={play} className="settle-flip">
      {children}
    </span>
  );
}
