'use client';

// MI-11 Status change glitch (DS §5.3): only when the value changes live, never on load. 160 ms of
// three frames of horizontal slice offset (±2 px) with a 1 px lime/saffron chromatic split, then the
// new label scrambles in (pass the label through <Scramble trigger="change">). Reduced motion →
// colour swap only.
// `useGlitch` + <GlitchSlices> render the slices *inside* an element that keeps its own classes (the
// slices inherit its padding and flex layout); <GlitchSwap> wraps arbitrary content.
import { useEffect, useState, type ReactNode } from 'react';

import { cn } from '@/lib/utils';

import { useReducedMotion } from './config';
import { useChangeCount } from './useChange';

export const GLITCH_MS = 160;

/** A non-zero key while a glitch for the latest change of `value` plays (0 otherwise). */
export function useGlitch(value: string): number {
  const reduced = useReducedMotion();
  const changes = useChangeCount(value);
  const [doneFor, setDoneFor] = useState(0);

  useEffect(() => {
    if (changes === 0) return;
    const id = setTimeout(() => {
      setDoneFor(changes);
    }, GLITCH_MS);
    return () => {
      clearTimeout(id);
    };
  }, [changes]);

  return !reduced && changes > 0 && doneFor !== changes ? changes : 0;
}

/** The two slice copies; place inside a `position: relative` element, after its content. */
export function GlitchSlices({ play, children }: { play: number; children: ReactNode }) {
  if (play === 0) return null;
  return (
    <>
      <span key={`t${play}`} aria-hidden data-slice="top" className="glitch-slice">
        {children}
      </span>
      <span key={`b${play}`} aria-hidden data-slice="bottom" className="glitch-slice">
        {children}
      </span>
    </>
  );
}

export function GlitchSwap({
  value,
  children,
  className,
}: {
  /** The value whose live change triggers the glitch (e.g. the status enum). */
  value: string;
  children: ReactNode;
  className?: string;
}) {
  const play = useGlitch(value);
  return (
    <span className={cn('relative inline-flex', className)} data-glitch={play > 0 || undefined}>
      {children}
      <GlitchSlices play={play}>{children}</GlitchSlices>
    </span>
  );
}
