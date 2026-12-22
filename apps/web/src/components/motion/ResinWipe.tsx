'use client';

// MI-19 Resin wipe (DS §5.3), for landing ↔ sandbox ↔ auth ↔ app boundaries: a resin panel (resin
// gradient + a noise edge) wipes bottom → top over 700 ms --ease-in-out, holds 80 ms at cover (the
// navigation happens there), then exits upward (65% of the enter, rule 1). Reduced motion → a fade.
// <ResinWipeProvider> renders the panel once; `useResinWipe()(go)` runs the wipe around `go`.
import { motion, useAnimate } from 'motion/react';
import { createContext, useCallback, useContext, useRef, type ReactNode } from 'react';

import { DUR, EASE, exitMs, REDUCED_FADE_MS, useReducedMotion } from './config';

export const WIPE_HOLD_MS = 80;

type Wipe = (go: () => void | Promise<void>) => Promise<void>;

const WipeContext = createContext<Wipe>(async (go) => {
  await go();
});

export function useResinWipe(): Wipe {
  return useContext(WipeContext);
}

const wait = (ms: number) =>
  new Promise<void>((r) => {
    setTimeout(r, ms);
  });

export function ResinWipeProvider({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const running = useRef(false);

  const wipe = useCallback<Wipe>(
    async (go) => {
      // A wipe already covering the screen: just navigate (no queueing, rule 4).
      if (running.current) {
        await go();
        return;
      }
      running.current = true;
      const el = scope.current;
      try {
        el.style.visibility = 'visible';
        if (reduced) {
          await animate(el, { y: '0%' }, { duration: 0 }); // place it, no travel
          await animate(el, { opacity: [0, 1] }, { duration: REDUCED_FADE_MS / 1000 });
          await go();
          await animate(el, { opacity: 0 }, { duration: REDUCED_FADE_MS / 1000 });
        } else {
          await animate(
            el,
            { y: ['100%', '0%'], opacity: 1 },
            { duration: DUR[5] / 1000, ease: EASE.inOut },
          );
          await go();
          await wait(WIPE_HOLD_MS);
          await animate(el, { y: '-100%' }, { duration: exitMs(DUR[5]) / 1000, ease: EASE.in });
        }
      } finally {
        el.style.visibility = 'hidden';
        running.current = false;
      }
    },
    [animate, reduced, scope],
  );

  return (
    <WipeContext.Provider value={wipe}>
      {children}
      <motion.div
        ref={scope}
        aria-hidden
        data-testid="resin-wipe"
        initial={{ y: '100%', opacity: 0 }}
        style={{ visibility: 'hidden' }}
        className="pointer-events-none fixed inset-0 z-[100] bg-[image:var(--resin-highlight),var(--resin-gradient)]"
      >
        {/* The noise edge: a turbulence band along the leading (top) edge. */}
        <svg className="absolute inset-x-0 -top-[12px] h-[24px] w-full opacity-60" aria-hidden>
          <filter id="resin-wipe-noise">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width="100%" height="100%" filter="url(#resin-wipe-noise)" />
        </svg>
      </motion.div>
    </WipeContext.Provider>
  );
}
