'use client';

// Motion config (P56b, DS §5.1–§5.2): the tokens as numbers for JS tweens, and the ONE reduced-motion
// gate every primitive reads. The gate is true when the OS asks for reduced motion, or inside a
// <MotionPreference reduce> (the /dev/motion toggle). CSS-driven primitives follow the same switch
// through the `reduced:` variant (globals.css: the media query OR [data-motion='reduce']).
import { MotionConfig } from 'motion/react';
import {
  createContext,
  createElement,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

/** --dur-1 … --dur-6 in ms. */
export const DUR = { 1: 120, 2: 180, 3: 240, 4: 400, 5: 700, 6: 1200 } as const;

/** --ease-out / --ease-in-out / --ease-in as cubic-bezier tuples (Motion's `ease`). */
export const EASE = {
  out: [0.16, 1, 0.3, 1],
  inOut: [0.65, 0, 0.35, 1],
  in: [0.7, 0, 0.84, 0],
} as const satisfies Record<string, readonly [number, number, number, number]>;

/** Orb, achievement toast, magnetic return. */
export const SPRING = { type: 'spring', stiffness: 420, damping: 32 } as const;

/** Rule 1: exits use 60–70% of the enter duration. */
export const exitMs = (enterMs: number) => Math.round(enterMs * 0.65);

/** The fallback for most entries: instant state + at most a 120 ms opacity fade. */
export const REDUCED_FADE_MS = DUR[1];

const ForcedReduce = createContext(false);

const QUERY = '(prefers-reduced-motion: reduce)';
const hasMatchMedia = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function';
const subscribeOs = (cb: () => void) => {
  if (!hasMatchMedia()) return () => undefined;
  const mq = window.matchMedia(QUERY);
  mq.addEventListener('change', cb);
  return () => {
    mq.removeEventListener('change', cb);
  };
};
const osReduced = () => hasMatchMedia() && window.matchMedia(QUERY).matches;

/**
 * True when animations must use the catalogue's reduced-motion fallback. Hydration-safe: the server
 * snapshot is false, and React re-renders with the OS value right after hydrating.
 */
export function useReducedMotion(): boolean {
  const forced = useContext(ForcedReduce);
  const os = useSyncExternalStore(subscribeOs, osReduced, () => false);
  return forced || os;
}

/**
 * Forces the reduced-motion fallback for a subtree (Motion components via MotionConfig, our hooks via
 * context, CSS via data-motion). Used by /dev/motion; the OS preference needs nothing.
 */
export function MotionPreference({
  reduce,
  children,
  className,
}: {
  reduce: boolean;
  children: ReactNode;
  className?: string;
}) {
  return createElement(
    ForcedReduce.Provider,
    { value: reduce },
    createElement(
      MotionConfig,
      { reducedMotion: reduce ? 'always' : 'user' },
      createElement('div', { 'data-motion': reduce ? 'reduce' : 'full', className }, children),
    ),
  );
}
