'use client';

// MI-13 Allocator remaining (DS §5.3): REMAINING rolls (NumberRoll, MI-02); at exactly 0.000 the
// value turns ok-fg (the caller's colour) and the Decide button gets a 1 px lime ring pulse, once per
// time it becomes ready. Reduced motion → instant (no pulse).
import { useReducedMotion } from './config';
import { useBecameTrue } from './useChange';

/**
 * The class for the button: "ready-pulse" from the moment it becomes ready (the ring animation runs
 * once); it drops while not ready, so the next "ready" replays it.
 */
export function useReadyPulse(ready: boolean): string | undefined {
  const reduced = useReducedMotion();
  const count = useBecameTrue(ready);
  return !reduced && ready && count > 0 ? 'ready-pulse' : undefined;
}
