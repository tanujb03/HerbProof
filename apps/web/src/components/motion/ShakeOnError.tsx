'use client';

// MI-16 Inline error (DS §5.3): when a field turns invalid (or its message changes), it shakes x ±3 px
// twice (240 ms) and the message slides down 4 px with a fade. The saffron border is the input's own
// aria-invalid style. Reduced motion → colour + text only.
import { useEffect, useRef, type ReactNode } from 'react';

import { cn } from '@/lib/utils';

import { DUR, EASE, useReducedMotion } from './config';
import { useChangeCount } from './useChange';

const SHAKE: Keyframe[] = [0, -3, 3, -3, 3, 0].map((x) => ({ transform: `translateX(${x}px)` }));

export function ShakeOnError({
  error,
  children,
  className,
}: {
  /** The current error message (null/undefined = valid). */
  error?: string | null;
  children: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const changes = useChangeCount(error ?? null);
  const ref = useRef<HTMLDivElement>(null);

  // Web Animations on a stable element: the field keeps its focus and value (no remount), and a new
  // error cancels the running shake (rule 4).
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced || changes === 0 || !error || typeof el.animate !== 'function') return;
    const a = el.animate(SHAKE, {
      duration: DUR[3],
      easing: `cubic-bezier(${EASE.inOut.join(',')})`,
    });
    return () => {
      a.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- replay per change only
  }, [changes]);

  return (
    <div ref={ref} className={cn(className)}>
      {children}
    </div>
  );
}

/** The field message under the input: slides down 4 px with a fade each time it changes. */
export function ErrorMessage({
  id,
  children,
  className,
}: {
  id?: string;
  children?: string | null;
  className?: string;
}) {
  const reduced = useReducedMotion();
  if (!children) return null;
  return (
    <span
      key={children}
      id={id}
      role="alert"
      className={cn('block text-text-xs text-bad-fg', !reduced && 'error-drop', className)}
    >
      {children}
    </span>
  );
}
