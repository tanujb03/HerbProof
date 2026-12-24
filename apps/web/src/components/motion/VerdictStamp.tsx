'use client';

// MI-33 Verdict stamp (DS §5.3): after a RESERVED decision succeeds — sign-off (18), QA decision
// (20), recall (21). Plays only after the server confirms, never on load (`play` is set by the
// page from the command's success, not from loaded data). The signature line draws (MI-23 path
// draw, 300 ms), then the stamp — mono uppercase, 2 px border, status colours — lands: scale
// 1.3 → 1, rotate −4° → −2°, opacity 0 → 1, 300 ms --ease-out, with a soft thud if sound is on.
// It stays in the header of the decided record (rotated −2°). Reduced motion: the stamp appears,
// no movement (the thud still plays: sound isn't motion).
import { useEffect } from 'react';

import { cn } from '@/lib/utils';

import { useReducedMotion } from './config';
import { soundThud } from './sound';

import type { ComponentProps } from 'react';

/** DECIDED: a QA disposition split across accept / quarantine / reject (none of the four alone). */
export type Verdict = 'SIGNED' | 'RELEASED' | 'REJECTED' | 'RECALLED' | 'DECIDED';

/** Signature line (300 ms) + stamp (300 ms): when the stamp lands, in ms after it mounts. */
export const STAMP_LAND_MS = 600;

const TONE: Record<Verdict, string> = {
  SIGNED: 'text-ok-fg border-ok-fg bg-ok-bg',
  RELEASED: 'text-ok-fg border-ok-fg bg-ok-bg',
  REJECTED: 'text-bad-fg border-bad-fg bg-bad-bg',
  RECALLED: 'text-bad-fg border-bad-fg bg-bad-bg',
  DECIDED: 'text-warn-fg border-warn-fg bg-warn-bg',
};

export function VerdictStamp({
  verdict,
  label,
  play = false,
  className,
}: {
  verdict: Verdict;
  /** The localised status label (`status.*`); English capitals only via CSS for Latin scripts. */
  label: string;
  /** True only right after the server confirmed the decision on this screen. */
  play?: boolean;
  className?: string;
}) {
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!play) return;
    const id = window.setTimeout(soundThud, reduced ? 0 : STAMP_LAND_MS);
    return () => {
      window.clearTimeout(id);
    };
  }, [play, reduced]);

  return (
    <span
      data-testid="verdict-stamp"
      data-verdict={verdict}
      data-play={play && !reduced ? 'true' : 'false'}
      className={cn(
        'verdict-stamp inline-flex shrink-0 select-none items-center rounded-sm border-2 px-[10px] py-[3px] font-mono text-[13px] font-semibold leading-[18px] tracking-[0.12em] uppercase',
        TONE[verdict],
        className,
      )}
    >
      {label}
    </span>
  );
}

/**
 * The hand-drawn signature line that precedes the stamp. Draws (MI-23, 300 ms) only when `play`;
 * otherwise (and with reduced motion) it is simply there.
 */
export function SignatureStroke({
  play = false,
  className,
  ...props
}: { play?: boolean } & ComponentProps<'svg'>) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 200 40"
      className={cn('h-[40px] w-[200px]', className)}
      {...props}
    >
      <path
        pathLength={1}
        fill="none"
        d="M4 30 C 30 4, 44 38, 66 20 S 100 8, 112 26 S 150 34, 196 12"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        className={play ? 'signature-draw' : undefined}
      />
    </svg>
  );
}
