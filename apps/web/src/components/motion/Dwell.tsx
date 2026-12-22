'use client';

// MI-31 Dwell easter egg (DS §5.3): landing scene 05, and the sandbox Trace page (6 s idle on the root
// lot: a tiny root sketch grows from the node). The children appear after `idleMs` of no input; any
// input hides them and restarts the wait. Reduced motion → off (never shown).
import { useEffect, useState, type ReactNode } from 'react';

import { useReducedMotion } from './config';

export const DWELL_MS = 6000;

const INPUTS = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;

export function Dwell({ idleMs = DWELL_MS, children }: { idleMs?: number; children: ReactNode }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (reduced) return;
    let id = setTimeout(() => {
      setShown(true);
    }, idleMs);
    const reset = () => {
      setShown(false);
      clearTimeout(id);
      id = setTimeout(() => {
        setShown(true);
      }, idleMs);
    };
    for (const e of INPUTS) window.addEventListener(e, reset, { passive: true });
    return () => {
      clearTimeout(id);
      for (const e of INPUTS) window.removeEventListener(e, reset);
    };
  }, [idleMs, reduced]);

  if (reduced || !shown) return null;
  return <div className="dwell-in">{children}</div>;
}
