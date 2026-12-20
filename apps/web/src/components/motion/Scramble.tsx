'use client';

// MI-01 Scramble in (DS §5.3): characters resolve left → right over 400 ms from the charset
// `0-9A-Z-·`; each character flips 3–5 times; fixed width (tnum), so no reflow. Runs on first view and
// on every value change. Reduced motion → the final text at once. Screen readers get the final text.
import { useEffect, useRef, useState } from 'react';

import { cn } from '@/lib/utils';

import { addTick } from './ticker';
import { useReducedMotion } from './useReducedMotion';

export const SCRAMBLE_CHARSET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-·';
export const SCRAMBLE_MS = 400;

const scrambles = (ch: string) => /[0-9A-Za-z]/.test(ch);

/** Deterministic pseudo-random pick, so a given (char, step) always shows the same glyph. */
function glyph(i: number, step: number): string {
  const h = Math.imul(i + 1, 2654435761) ^ Math.imul(step + 7, 40503);
  return SCRAMBLE_CHARSET[Math.abs(h) % SCRAMBLE_CHARSET.length] ?? '0';
}

/** The text shown `elapsed` ms into a scramble of `text`. Exported for tests. */
export function scrambleFrame(text: string, elapsed: number, duration = SCRAMBLE_MS): string {
  const n = text.length;
  let out = '';
  for (let i = 0; i < n; i++) {
    const ch = text[i] ?? '';
    const resolveAt = (duration * (i + 1)) / n;
    if (!scrambles(ch) || elapsed >= resolveAt) {
      out += ch;
      continue;
    }
    const flips = 3 + (i % 3); // 3–5 flips per character
    const step = Math.floor((elapsed / resolveAt) * flips);
    out += glyph(i, step);
  }
  return out;
}

export interface ScrambleProps {
  text: string;
  className?: string;
}

export function Scramble({ text, className }: ScrambleProps) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  // Without IntersectionObserver (server, old browsers) the element counts as seen at once.
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined');
  const [frame, setFrame] = useState<{ text: string; shown: string } | null>(null);

  // First view: start when the element enters the viewport.
  useEffect(() => {
    const el = ref.current;
    if (seen || !el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setSeen(true);
        io.disconnect();
      }
    });
    io.observe(el);
    return () => {
      io.disconnect();
    };
  }, [seen]);

  useEffect(() => {
    if (!seen || reduced) return;
    let start: number | null = null;
    // A new value kills the running scramble (interruptible, no queueing).
    return addTick((now) => {
      start ??= now;
      const elapsed = now - start;
      const done = elapsed >= SCRAMBLE_MS;
      setFrame(done ? null : { text, shown: scrambleFrame(text, elapsed) });
      return !done;
    });
  }, [text, seen, reduced]);

  const shown = !reduced && frame?.text === text ? frame.shown : text;

  return (
    <span ref={ref} className={cn('tnum inline-block whitespace-pre', className)}>
      <span aria-hidden>{shown}</span>
      <span className="sr-only">{text}</span>
    </span>
  );
}
