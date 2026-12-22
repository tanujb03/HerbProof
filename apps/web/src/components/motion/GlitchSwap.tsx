'use client';

// MI-11 Status change glitch (DS §5.3): only when the value changes live, never on load. 160 ms of
// three frames of horizontal slice offset (±2 px) with a 1 px lime/saffron chromatic split, then the
// new label scrambles in (pass the label through <Scramble trigger="change">). Reduced motion →
// colour swap only.
import { useEffect, useState, type ReactNode } from 'react';

import { cn } from '@/lib/utils';

import { useReducedMotion } from './config';
import { useChangeCount } from './useChange';

export const GLITCH_MS = 160;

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
  const reduced = useReducedMotion();
  const changes = useChangeCount(value);
  const [doneFor, setDoneFor] = useState(0);
  const glitching = !reduced && changes > 0 && doneFor !== changes ? changes : 0;

  useEffect(() => {
    if (changes === 0) return;
    const id = setTimeout(() => {
      setDoneFor(changes);
    }, GLITCH_MS);
    return () => {
      clearTimeout(id);
    };
  }, [changes]);

  return (
    <span
      className={cn('relative inline-flex', className)}
      data-glitch={glitching > 0 || undefined}
    >
      {children}
      {glitching > 0 && (
        <>
          <span key={`t${glitching}`} aria-hidden data-slice="top" className="glitch-slice">
            {children}
          </span>
          <span key={`b${glitching}`} aria-hidden data-slice="bottom" className="glitch-slice">
            {children}
          </span>
        </>
      )}
    </span>
  );
}
