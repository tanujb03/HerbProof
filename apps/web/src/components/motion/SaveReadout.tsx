'use client';

// MI-14 Autosave readout (DS §5.3), for draft forms: `SAVING…` (mono, a 3-dot typing cadence of
// 300 ms) → `SAVED · 10:42` scrambles in (MI-01) → fades to muted after 2 s. Errors flip to
// `NOT SAVED · RETRY` in bad-fg (a button when `onRetry` is given). Reduced motion → text swap.
// Copy comes from the caller (e.g. lots.create.autosave.*, with formatClock for the time).
import { useEffect, useState } from 'react';

import { cn } from '@/lib/utils';

import { useReducedMotion } from './config';
import { Scramble } from './Scramble';
import { useBecameTrue } from './useChange';

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export const DOT_MS = 300;
export const MUTE_AFTER_MS = 2000;

export interface SaveReadoutProps {
  state: SaveState;
  /** "SAVING…" (a trailing … or ... is replaced by the animated dots). */
  savingLabel: string;
  /** "SAVED · 10:42" */
  savedLabel: string;
  /** "NOT SAVED · RETRY" */
  failedLabel: string;
  onRetry?: () => void;
  className?: string;
}

export function SaveReadout({
  state,
  savingLabel,
  savedLabel,
  failedLabel,
  onRetry,
  className,
}: SaveReadoutProps) {
  const reduced = useReducedMotion();
  const [dots, setDots] = useState(3);
  // Each save (→ 'saved') gets its own 2 s highlight, even with the same `SAVED · 10:42` text.
  const saves = useBecameTrue(state === 'saved');
  const [mutedFor, setMutedFor] = useState(-1);

  useEffect(() => {
    if (state !== 'saving' || reduced) return;
    const id = setInterval(() => {
      setDots((d) => (d + 1) % 4);
    }, DOT_MS);
    return () => {
      clearInterval(id);
    };
  }, [state, reduced]);

  useEffect(() => {
    if (state !== 'saved') return;
    const id = setTimeout(() => {
      setMutedFor(saves);
    }, MUTE_AFTER_MS);
    return () => {
      clearTimeout(id);
    };
  }, [state, saves]);

  const base = cn('inline-flex h-[20px] items-center font-mono text-text-2xs tnum', className);

  if (state === 'idle') return <span aria-live="polite" className={base} />;

  if (state === 'saving') {
    const stem = savingLabel.replace(/(…|\.\.\.)$/, '');
    return (
      <span aria-live="polite" className={cn(base, 'text-fg-muted')}>
        <span className="sr-only">{savingLabel}</span>
        <span aria-hidden>
          {stem}
          <span className="inline-block w-[3ch]">{reduced ? '…' : '.'.repeat(dots)}</span>
        </span>
      </span>
    );
  }

  if (state === 'error') {
    return (
      <span aria-live="polite" className={cn(base, 'text-bad-fg')}>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="underline-offset-[3px] hover:underline"
          >
            {failedLabel}
          </button>
        ) : (
          failedLabel
        )}
      </span>
    );
  }

  const muted = mutedFor === saves;
  return (
    <span
      aria-live="polite"
      data-muted={muted || undefined}
      className={cn(
        base,
        'transition-colors duration-[var(--dur-4)]',
        muted ? 'text-fg-muted' : 'text-fg',
      )}
    >
      <Scramble text={savedLabel} />
    </span>
  );
}
