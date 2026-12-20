'use client';

// One place to read the reduced-motion preference (Motion's hook; false when matchMedia is absent).
import { useReducedMotion as useMotionReducedMotion } from 'motion/react';

export function useReducedMotion(): boolean {
  return useMotionReducedMotion() ?? false;
}
