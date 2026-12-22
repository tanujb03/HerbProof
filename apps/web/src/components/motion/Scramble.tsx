'use client';

// MI-01 Scramble in (DS §5.3): characters resolve left → right over 400 ms from the charset
// `0-9A-Z-·`; each character flips 3–5 times; fixed width (tnum), so no reflow. One shared rAF loop
// drives every instance (ticker.ts, DS §5.5). Triggers:
//   "view"   first view + every value change (codes, readouts, kickers);
//   "change" value changes only, never on load (StatusBadge via GlitchSwap);
//   "hover"  first view + value changes + pointer hover (HUD labels on showcase).
// Reduced motion → the final text at once. Idle = the plain text once; while scrambling, the glyphs
// are aria-hidden and screen readers get the final text.
import { useEffect, useRef, useState } from 'react';

import { cn } from '@/lib/utils';

import { useReducedMotion } from './config';
import { addTick } from './ticker';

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
    const step = Math.floor((Math.max(0, elapsed) / resolveAt) * flips);
    out += glyph(i, step);
  }
  return out;
}

export type ScrambleTrigger = 'view' | 'change' | 'hover';

export interface ScrambleProps {
  text: string;
  trigger?: ScrambleTrigger;
  durationMs?: number;
  /** Wait before resolving (the glyphs show meanwhile); LeaderLine uses it to follow its line. */
  delayMs?: number;
  className?: string;
}

export function Scramble({
  text,
  trigger = 'view',
  durationMs = SCRAMBLE_MS,
  delayMs = 0,
  className,
}: ScrambleProps) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  // Without IntersectionObserver (server, old browsers) the element counts as seen at once.
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined');
  // `run` changes start a scramble: first view, value change, hover.
  const [run, setRun] = useState(0);
  const [prevText, setPrevText] = useState(text);
  const [frame, setFrame] = useState<{ run: number; shown: string } | null>(null);

  if (text !== prevText) {
    setPrevText(text);
    setRun((r) => r + 1);
  }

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

  // First view counts as a run, except for "change" (never on load).
  const [viewed, setViewed] = useState(false);
  if (seen && !viewed) {
    setViewed(true);
    if (trigger !== 'change') setRun((r) => r + 1);
  }

  useEffect(() => {
    if (run === 0 || reduced || !seen) return;
    let start: number | null = null;
    // A new run kills the running one (interruptible, no queueing).
    return addTick((now) => {
      start ??= now;
      const elapsed = now - start - delayMs;
      const done = elapsed >= durationMs;
      setFrame(done ? null : { run, shown: scrambleFrame(text, elapsed, durationMs) });
      return !done;
    });
    // `text` is read at the start of each run; a text change bumps `run`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, reduced, seen, durationMs, delayMs]);

  const active = !reduced && frame !== null && frame.run === run;

  return (
    <span
      ref={ref}
      className={cn('tnum inline-block whitespace-pre', className)}
      onPointerEnter={
        trigger === 'hover'
          ? () => {
              setRun((r) => r + 1);
            }
          : undefined
      }
    >
      {active ? (
        <>
          <span aria-hidden>{frame.shown}</span>
          <span className="sr-only">{text}</span>
        </>
      ) : (
        text
      )}
    </span>
  );
}
