'use client';

// MI-02 Number roll (DS §5.3): tween from the old to the new value over 400 ms (--ease-out), formatted
// every frame with the final value's decimals; fixed-width digits. The first render and the end of
// every tween show the exact given text (quantities come from integer grams; the tween is display only).
import { animate } from 'motion/react';
import { useEffect, useState } from 'react';

import { cn } from '@/lib/utils';

import { useReducedMotion } from './useReducedMotion';

export const ROLL_MS = 400;
const EASE_OUT = [0.16, 1, 0.3, 1] as const;

const decimalsOf = (s: string) => {
  const dot = s.indexOf('.');
  return dot === -1 ? 0 : s.length - dot - 1;
};

export interface NumberRollProps {
  /** Decimal text, e.g. "179.500" (its decimals are kept on every frame). */
  value: string;
  className?: string;
}

export function NumberRoll({ value, className }: NumberRollProps) {
  const reduced = useReducedMotion();
  const [prev, setPrev] = useState(value);
  const [roll, setRoll] = useState<{ from: string; to: string } | null>(null);
  const [frame, setFrame] = useState<string | null>(null);

  // A new value starts a roll from the previous one (adjusting state during render, not in an effect).
  if (value !== prev) {
    setPrev(value);
    const ok = Number.isFinite(Number(prev)) && Number.isFinite(Number(value));
    setRoll(!reduced && ok ? { from: prev, to: value } : null);
    setFrame(!reduced && ok ? prev : null);
  }

  useEffect(() => {
    if (!roll) return;
    const digits = decimalsOf(roll.to);
    const controls = animate(Number(roll.from), Number(roll.to), {
      duration: ROLL_MS / 1000,
      ease: EASE_OUT,
      onUpdate: (v) => {
        setFrame(v.toFixed(digits));
      },
      onComplete: () => {
        setFrame(null);
        setRoll(null);
      },
    });
    return () => {
      controls.stop();
    };
  }, [roll]);

  const shown = roll?.to === value && frame !== null ? frame : value;

  return (
    <span className={cn('tnum inline-block', className)} style={{ minWidth: `${value.length}ch` }}>
      <span aria-hidden>{shown}</span>
      <span className="sr-only">{value}</span>
    </span>
  );
}
