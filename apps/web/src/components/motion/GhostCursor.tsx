'use client';

// MI-24 Ghost cursor (DS §5.3), the Copilot actuator's pointer: travels on an eased curve (280–600 ms
// by distance), a ring ripple on click (scale .6 → 1.4, 300 ms), and a name tag that lags behind on
// the spring (~60 ms). Reduced motion → no travel (it jumps), rings only. Positions are viewport px.
import { animate, motion, useMotionValue, useSpring } from 'motion/react';
import { useEffect, useRef } from 'react';

import { cn } from '@/lib/utils';

import { EASE, SPRING, useReducedMotion } from './config';

export interface Point {
  x: number;
  y: number;
}

/** Travel time by distance: 280 ms close by, up to 600 ms across the screen. */
export function cursorTravelMs(distance: number): number {
  return Math.round(Math.min(600, Math.max(280, 280 + distance * 0.4)));
}

/** A point on the curved path (a quadratic Bézier bowed 15% of the distance to the side). */
export function curvePoint(from: Point, to: Point, t: number): Point {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const c = { x: from.x + dx / 2 - dy * 0.15, y: from.y + dy / 2 + dx * 0.15 };
  const u = 1 - t;
  return {
    x: u * u * from.x + 2 * u * t * c.x + t * t * to.x,
    y: u * u * from.y + 2 * u * t * c.y + t * t * to.y,
  };
}

export function GhostCursor({
  to,
  name,
  clickKey = 0,
  onArrive,
  className,
}: {
  /** Where the cursor should go (null = hidden). */
  to: Point | null;
  /** The tag under the cursor, e.g. "Copilot". */
  name: string;
  /** Bump to play a click ripple at the current position. */
  clickKey?: number;
  onArrive?: () => void;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const x = useMotionValue(to?.x ?? 0);
  const y = useMotionValue(to?.y ?? 0);
  const tagX = useSpring(x, SPRING);
  const tagY = useSpring(y, SPRING);
  const arrive = useRef(onArrive);

  useEffect(() => {
    arrive.current = onArrive;
  });

  useEffect(() => {
    if (!to) return;
    const from = { x: x.get(), y: y.get() };
    if (reduced) {
      x.jump(to.x);
      y.jump(to.y);
      arrive.current?.();
      return;
    }
    const ms = cursorTravelMs(Math.hypot(to.x - from.x, to.y - from.y));
    const controls = animate(0, 1, {
      duration: ms / 1000,
      ease: EASE.inOut,
      onUpdate: (t) => {
        const p = curvePoint(from, to, t);
        x.set(p.x);
        y.set(p.y);
      },
      onComplete: () => arrive.current?.(),
    });
    return () => {
      controls.stop();
    };
  }, [to, reduced, x, y]);

  if (!to) return null;

  return (
    <div aria-hidden className={cn('pointer-events-none fixed left-0 top-0 z-[90]', className)}>
      <motion.div className="absolute left-0 top-0" style={{ x, y }}>
        <svg
          width="18"
          height="18"
          viewBox="0 0 18 18"
          className="-translate-x-[2px] -translate-y-[2px] text-fg"
        >
          <path
            d="M2 2 L15 8 L9 10 L7 16 Z"
            fill="currentColor"
            stroke="var(--bg-card)"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
        {/* One ripple per click; a new click replaces it (its animation ends transparent). */}
        {clickKey > 0 && (
          <span
            key={clickKey}
            data-testid="cursor-ripple"
            className="cursor-ripple absolute -left-[12px] -top-[12px] size-[24px] rounded-pill border-2 border-lime"
          />
        )}
      </motion.div>
      <motion.div className="absolute left-0 top-0" style={{ x: tagX, y: tagY }}>
        <span className="ml-[16px] mt-[18px] inline-block whitespace-nowrap rounded-sm bg-lime px-[6px] py-[1px] font-mono text-text-2xs text-ink">
          {name}
        </span>
      </motion.div>
    </div>
  );
}
