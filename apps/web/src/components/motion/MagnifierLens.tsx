'use client';

// MI-29 Magnifier lens (DS §5.3), the hero's lens: follows the pointer inside its (relative) parent
// with a lerp of .14 per frame; the rim scales 1.0 → 1.06 on fast moves (by velocity) and settles.
// Fine pointers only. Reduced motion (or touch) → static, centred. Children = what the lens shows.
import { useEffect, useRef, type ReactNode } from 'react';

import { cn } from '@/lib/utils';

import { useReducedMotion } from './config';
import { addTick } from './ticker';

export const LENS_LERP = 0.14;
export const RIM_MAX = 1.06;

/** One frame of the lens: position lerp and the velocity-driven rim scale (exported for tests). */
export function lensStep(
  pos: { x: number; y: number; rim: number },
  target: { x: number; y: number },
): { x: number; y: number; rim: number } {
  const x = pos.x + (target.x - pos.x) * LENS_LERP;
  const y = pos.y + (target.y - pos.y) * LENS_LERP;
  const v = Math.hypot(x - pos.x, y - pos.y); // px per frame
  const want = 1 + Math.min(RIM_MAX - 1, v * 0.004);
  return { x, y, rim: pos.rim + (want - pos.rim) * 0.2 };
}

export function MagnifierLens({
  size = 160,
  children,
  className,
}: {
  size?: number;
  children?: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const rimRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const parent = el?.parentElement;
    if (!el || !parent) return;
    const centre = () => ({ x: parent.clientWidth / 2, y: parent.clientHeight / 2 });
    const place = (p: { x: number; y: number; rim: number }) => {
      el.style.transform = `translate(${p.x - size / 2}px, ${p.y - size / 2}px)`;
      if (rimRef.current) rimRef.current.style.transform = `scale(${p.rim})`;
    };
    let pos = { ...centre(), rim: 1 };
    place(pos);
    if (reduced || !window.matchMedia('(pointer: fine)').matches) return;

    let target = centre();
    let stop: (() => void) | null = null;
    const run = () => {
      stop ??= addTick(() => {
        pos = lensStep(pos, target);
        place(pos);
        const settled =
          Math.abs(pos.x - target.x) < 0.3 &&
          Math.abs(pos.y - target.y) < 0.3 &&
          Math.abs(pos.rim - 1) < 0.002;
        if (settled) stop = null;
        return !settled;
      });
    };
    const move = (e: PointerEvent) => {
      const r = parent.getBoundingClientRect();
      target = { x: e.clientX - r.left, y: e.clientY - r.top };
      run();
    };
    const leave = () => {
      target = centre();
      run();
    };
    parent.addEventListener('pointermove', move);
    parent.addEventListener('pointerleave', leave);
    return () => {
      parent.removeEventListener('pointermove', move);
      parent.removeEventListener('pointerleave', leave);
      stop?.();
    };
  }, [reduced, size]);

  return (
    <div
      ref={ref}
      aria-hidden
      className={cn('pointer-events-none absolute left-0 top-0', className)}
      style={{ width: size, height: size }}
    >
      <div
        ref={rimRef}
        className="size-full overflow-hidden rounded-pill border-2 border-fg/70 bg-bg-card/30 shadow-3 backdrop-blur-[1px]"
      >
        {children}
      </div>
    </div>
  );
}
