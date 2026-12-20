'use client';

// The active organisation (sent as X-Org-Id). Kept in localStorage so a reload stays in the same org;
// the shell's org switcher writes it.
import { useSyncExternalStore } from 'react';

const KEY = 'hp.org';
const listeners = new Set<() => void>();
let current: string | null = null;
let loaded = false;

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  try {
    current = window.localStorage.getItem(KEY);
  } catch {
    current = null;
  }
}

export function getOrgId(): string | null {
  load();
  return current;
}

export function setOrgId(orgId: string | null): void {
  load();
  current = orgId;
  try {
    if (orgId) window.localStorage.setItem(KEY, orgId);
    else window.localStorage.removeItem(KEY);
  } catch {
    /* storage may be unavailable (private mode); the in-memory value still works */
  }
  for (const l of listeners) l();
}

export function useOrgId(): string | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getOrgId,
    () => null,
  );
}
