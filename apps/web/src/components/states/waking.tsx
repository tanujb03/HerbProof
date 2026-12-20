'use client';

// Cold start (screen 31, P56): when the API sleeps (Render free tier) `apiCold` fires; we poll
// /api/ready every 3 s with jitter until it answers 200, then refetch what failed and dismiss.
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { apiEvents } from '@/lib/api/events';

export interface Waking {
  waking: boolean;
  /** ms since the API was first seen asleep in this episode. */
  since: number | null;
}

const Ctx = createContext<Waking>({ waking: false, since: null });
export const useWaking = () => useContext(Ctx);

export const POLL_MS = 3000;
/** 3 s ± up to 600 ms, so many tabs don't hit the API in lockstep. */
export const nextDelay = (rand: () => number = Math.random) =>
  POLL_MS + Math.round((rand() - 0.5) * 1200);

export function WakingProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [since, setSince] = useState<number | null>(null);

  useEffect(
    () =>
      apiEvents.on('apiCold', () => {
        setSince((s) => s ?? Date.now());
      }),
    [],
  );
  useEffect(
    () =>
      apiEvents.on('apiWarm', () => {
        setSince(null);
      }),
    [],
  );

  useEffect(() => {
    if (since === null) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const res = await fetch('/api/ready', { cache: 'no-store' });
        if (res.ok && !stopped) {
          setSince(null);
          apiEvents.emit('apiWarm', undefined);
          void qc.refetchQueries({ type: 'active', predicate: (q) => q.state.status === 'error' });
          return;
        }
      } catch {
        /* still asleep */
      }
      if (!stopped) timer = setTimeout(() => void poll(), nextDelay());
    };
    timer = setTimeout(() => void poll(), nextDelay());
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [since, qc]);

  return <Ctx.Provider value={{ waking: since !== null, since }}>{children}</Ctx.Provider>;
}
