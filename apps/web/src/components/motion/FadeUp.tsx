'use client';

// FadeUp (DS §5.2, MI-18 sections): opacity 0 → 1 and y 8 → 0 over --dur-3 (240 ms, --ease-out),
// staggered 30 ms per group, at most 5 groups (index ≥ 4 shares the last delay).
// Reduced motion → a 120 ms opacity fade only.
import { motion } from 'motion/react';

import { useReducedMotion } from './useReducedMotion';

import type { ComponentProps } from 'react';

export const FADE_STAGGER_MS = 30;
export const FADE_MAX_GROUPS = 5;

export const fadeDelay = (index: number) =>
  (Math.min(Math.max(index, 0), FADE_MAX_GROUPS - 1) * FADE_STAGGER_MS) / 1000;

export interface FadeUpProps extends ComponentProps<typeof motion.div> {
  index?: number;
}

export function FadeUp({ index = 0, ...rest }: FadeUpProps) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={
        reduced
          ? { duration: 0.12 }
          : { duration: 0.24, ease: [0.16, 1, 0.3, 1], delay: fadeDelay(index) }
      }
      {...rest}
    />
  );
}
