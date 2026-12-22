'use client';

// Change counters for "only on change, never on load" animations (MI-11/12/13/16). Remounting a
// keyed element restarts its CSS animation; a new change interrupts the running one (rule 4).
import { useState } from 'react';

/** Bumps every time `value` changes after the first render (0 = never changed). */
export function useChangeCount(value: unknown): number {
  const [prev, setPrev] = useState(value);
  const [count, setCount] = useState(0);
  if (!Object.is(value, prev)) {
    setPrev(value);
    setCount((c) => c + 1);
  }
  return count;
}

/** Bumps every time `flag` turns from false to true after the first render. */
export function useBecameTrue(flag: boolean): number {
  const [prev, setPrev] = useState(flag);
  const [count, setCount] = useState(0);
  if (flag !== prev) {
    setPrev(flag);
    if (flag) setCount((c) => c + 1);
  }
  return count;
}
