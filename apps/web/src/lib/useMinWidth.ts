'use client';

// `(min-width: Npx)` as a live boolean: false on the server and during hydration, then the real
// value (useSyncExternalStore, no effect + setState round trip).
import { useSyncExternalStore } from 'react';

export function useMinWidth(px: number): boolean {
  const query = `(min-width: ${String(px)}px)`;
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener('change', cb);
      return () => {
        m.removeEventListener('change', cb);
      };
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
