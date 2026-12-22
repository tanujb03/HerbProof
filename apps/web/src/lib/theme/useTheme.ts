'use client';

// Theme state (P50): preference (light | dark | system) in localStorage, resolved onto
// <html data-theme>. One small external store so every toggle on the page stays in sync.
import { useCallback, useSyncExternalStore } from 'react';

import { revealTheme } from '@/components/motion/themeReveal';

import { THEME_KEY } from './themeScript';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};

function readPreference(): ThemePreference {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

const systemDark = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  return pref === 'system' ? (systemDark() ? 'dark' : 'light') : pref;
}

export function applyTheme(pref: ThemePreference): void {
  try {
    if (pref === 'system') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, pref);
  } catch {
    // Private mode: the choice still applies to this page.
  }
  document.documentElement.dataset.theme = resolveTheme(pref);
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener('change', listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    mq.removeEventListener('change', listener);
    window.removeEventListener('storage', listener);
  };
}

const snapshot = () => `${readPreference()}:${document.documentElement.dataset.theme ?? 'light'}`;

export function useTheme(): {
  preference: ThemePreference;
  resolved: ResolvedTheme;
  /** `origin`: viewport px the MI-32 reveal grows from (default: the top-right corner). */
  setTheme: (pref: ThemePreference, origin?: { x: number; y: number }) => void;
} {
  const value = useSyncExternalStore(subscribe, snapshot, () => 'system:light');
  const [preference, resolved] = value.split(':') as [ThemePreference, ResolvedTheme];
  const setTheme = useCallback((pref: ThemePreference, origin?: { x: number; y: number }) => {
    // MI-32: reveal only when the resolved theme actually changes.
    if (resolveTheme(pref) === document.documentElement.dataset.theme) {
      applyTheme(pref);
      return;
    }
    revealTheme(
      () => {
        applyTheme(pref);
      },
      { origin },
    );
  }, []);
  return { preference, resolved, setTheme };
}
