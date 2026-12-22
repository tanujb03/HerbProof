'use client';

// MI-32 Theme switch (DS §5.3): the new theme is revealed by a circle growing from the toggle's
// position (View Transitions API, 500 ms --ease-in-out). Without the API → a 240 ms colour
// cross-fade. Reduced motion → instant.
import { EASE } from './config';

export const THEME_REVEAL_MS = 500;

export interface RevealOptions {
  /** Viewport px the circle grows from (default: the top-right corner, where the account menu is). */
  origin?: { x: number; y: number };
  /** Force the reduced fallback (e.g. inside <MotionPreference reduce>). */
  reduced?: boolean;
}

/** The radius that covers the viewport from `origin` (exported for tests). */
export function revealRadius(origin: { x: number; y: number }, w: number, h: number): number {
  return Math.ceil(Math.hypot(Math.max(origin.x, w - origin.x), Math.max(origin.y, h - origin.y)));
}

type ViewTransitionDoc = Document & {
  startViewTransition?: (cb: () => void) => { ready: Promise<void> };
};

export function revealTheme(apply: () => void, opts: RevealOptions = {}): void {
  if (typeof window === 'undefined') {
    apply();
    return;
  }
  const reduced =
    opts.reduced === true ||
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (reduced) {
    apply();
    return;
  }
  const doc = document as ViewTransitionDoc;
  const root = document.documentElement;
  if (typeof doc.startViewTransition !== 'function') {
    root.classList.add('theme-fade');
    apply();
    setTimeout(() => {
      root.classList.remove('theme-fade');
    }, 260);
    return;
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  const o = opts.origin ?? { x: w - 24, y: 24 };
  const r = revealRadius(o, w, h);
  const vt = doc.startViewTransition(apply);
  // `ready` rejects when this transition is skipped (a newer switch, a hidden tab): nothing to do.
  vt.ready
    .then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${o.x}px ${o.y}px)`, `circle(${r}px at ${o.x}px ${o.y}px)`] },
        {
          duration: THEME_REVEAL_MS,
          easing: `cubic-bezier(${EASE.inOut.join(',')})`,
          pseudoElement: '::view-transition-new(root)',
        },
      );
    })
    .catch(() => undefined);
}
