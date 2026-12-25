'use client';

// MI-22 Investigation pulse (DS §5.3): the ring scales 1 → 2.2 and fades .5 → 0 in a 1.6 s loop
// (.investigation-pulse in tokens.css), with a per-instance phase so a list of flagged lots doesn't
// throb in sync. The phase comes from useId, so server and client agree. Reduced motion → a static
// ring.
// Plain class joining, not cn(): 'investigation-pulse' never conflicts with a caller's classes, and
// the public passport (which shows this dot) then ships no tailwind-merge.
import { useId, type ComponentProps } from 'react';

export const PULSE_MS = 1600;

/** A stable phase in [0, 1600) ms for an id (exported for tests). */
export function pulsePhase(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return Math.abs(h) % PULSE_MS;
}

export function Pulse({ className, style, ...props }: ComponentProps<'span'>) {
  const id = useId();
  return (
    <span
      className={className ? `investigation-pulse ${className}` : 'investigation-pulse'}
      style={
        { ...style, '--pulse-delay': `-${pulsePhase(id)}ms` } as ComponentProps<'span'>['style']
      }
      {...props}
    />
  );
}
