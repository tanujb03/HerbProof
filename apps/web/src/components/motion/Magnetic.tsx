'use client';

// MI-05 Magnetic CTA (DS §5.3): within 80 px of the pointer the element translates up to 6 px toward
// it and its label 3 px (parallax); on release it returns with the spring. Fine pointers only (never
// on touch). Reduced motion → off.
import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from 'motion/react';
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

import { cn } from '@/lib/utils';

import { SPRING, useReducedMotion } from './config';

const FINE = '(pointer: fine)';
const subscribeFine = (cb: () => void) => {
  const mq = window.matchMedia(FINE);
  mq.addEventListener('change', cb);
  return () => {
    mq.removeEventListener('change', cb);
  };
};
const isFine = () => window.matchMedia(FINE).matches;

export const MAGNET_RADIUS = 80;
export const MAGNET_PULL = 6;

/** Offset toward the pointer: linear falloff to 0 at the radius, capped at `pull` px. */
export function magnetOffset(
  dx: number,
  dy: number,
  halfW: number,
  halfH: number,
  pull = MAGNET_PULL,
): { x: number; y: number } {
  // Distance from the element's edge (0 inside the box).
  const ex = Math.max(0, Math.abs(dx) - halfW);
  const ey = Math.max(0, Math.abs(dy) - halfH);
  const edge = Math.hypot(ex, ey);
  if (edge > MAGNET_RADIUS) return { x: 0, y: 0 };
  const len = Math.hypot(dx, dy) || 1;
  const strength = 1 - edge / MAGNET_RADIUS;
  return { x: (dx / len) * pull * strength, y: (dy / len) * pull * strength };
}

const LabelOffset = createContext<{ x: MotionValue<number>; y: MotionValue<number> } | null>(null);

/** The label inside a magnetic button: moves half as far as the button (3 px parallax). */
export function MagneticLabel({ children }: { children: ReactNode }) {
  const o = useContext(LabelOffset);
  return (
    <motion.span className="inline-flex" style={o ?? undefined}>
      {children}
    </motion.span>
  );
}

export function Magnetic({ children, className }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const fine = useSyncExternalStore(subscribeFine, isFine, () => false);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, SPRING);
  const sy = useSpring(y, SPRING);
  const lx = useTransform(sx, (v) => v / 2);
  const ly = useTransform(sy, (v) => v / 2);

  const enabled = fine && !reduced;

  useEffect(() => {
    if (!enabled) {
      x.set(0);
      y.set(0);
      return;
    }
    const move = (e: PointerEvent) => {
      const el = ref.current;
      if (!el || e.pointerType !== 'mouse') return;
      const r = el.getBoundingClientRect();
      const o = magnetOffset(
        e.clientX - (r.left + r.width / 2),
        e.clientY - (r.top + r.height / 2),
        r.width / 2,
        r.height / 2,
      );
      x.set(o.x);
      y.set(o.y);
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
    };
  }, [enabled, x, y]);

  return (
    <motion.span
      ref={ref}
      className={cn('inline-flex', className)}
      style={enabled ? { x: sx, y: sy } : undefined}
    >
      <LabelOffset.Provider value={enabled ? { x: lx, y: ly } : null}>
        {children}
      </LabelOffset.Provider>
    </motion.span>
  );
}
