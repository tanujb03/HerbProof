'use client';

// MI-21 Achievement (DS §5.3), sandbox only: a lime card springs in from below (scale .9 → 1, the
// spring), the trophy stamps (scale 1.4 → 1, 300 ms), 6 resin specks burst 24 px, and a chime plays
// if sound is on. Reduced motion → a fade. `showAchievement` puts it in the toast stack (sonner).
import { Trophy } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, type CSSProperties } from 'react';
import { toast } from 'sonner';

import { cn } from '@/lib/utils';

import { REDUCED_FADE_MS, SPRING, useReducedMotion } from './config';
import { soundChime } from './sound';

/** The 6 speck offsets: evenly spaced, 24 px out (exported for tests). */
export const SPECKS = Array.from({ length: 6 }, (_, i) => {
  const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
  return { dx: Math.round(Math.cos(a) * 24), dy: Math.round(Math.sin(a) * 24) };
});

export function Achievement({
  title,
  body,
  className,
}: {
  title: string;
  body?: string;
  className?: string;
}) {
  const reduced = useReducedMotion();
  useEffect(() => {
    soundChime();
  }, []);
  return (
    <motion.div
      role="status"
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.9 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
      transition={reduced ? { duration: REDUCED_FADE_MS / 1000 } : SPRING}
      className={cn(
        'flex w-[360px] items-center gap-[12px] rounded-md bg-lime px-[16px] py-[12px] text-ink shadow-3',
        className,
      )}
    >
      <span className="relative inline-flex size-[32px] shrink-0 items-center justify-center">
        {!reduced &&
          SPECKS.map((s, i) => (
            <span
              key={i}
              aria-hidden
              className="speck"
              style={{ '--dx': `${s.dx}px`, '--dy': `${s.dy}px` } as CSSProperties}
            />
          ))}
        <Trophy aria-hidden className={cn('size-[22px]', !reduced && 'stamp-in')} />
      </span>
      <span className="min-w-0">
        <span className="block text-text-sm font-semibold">{title}</span>
        {body && <span className="block text-text-xs opacity-80">{body}</span>}
      </span>
    </motion.div>
  );
}

export function showAchievement(title: string, body?: string): void {
  // The global toast frame (ink, padding, lime bar) would wrap and clip the card: neutralise it here.
  toast.custom(() => <Achievement title={title} body={body} />, {
    duration: 5000,
    classNames: { toast: 'bg-transparent! p-0! shadow-none! before:hidden!' },
  });
}
