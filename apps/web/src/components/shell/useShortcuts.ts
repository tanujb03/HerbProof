'use client';

// Global keys (screen 00 §6): ⌘/Ctrl K palette · ⌘/Ctrl J Copilot · g l / g w / g t · ? · [.
// Letter keys are ignored while typing in a field.
import { useEffect, useRef } from 'react';

export interface ShortcutHandlers {
  palette: () => void;
  copilot: () => void;
  go: (where: 'lots' | 'mywork' | 'trace') => void;
  help: () => void;
  sidebar: () => void;
}

const typing = (el: EventTarget | null) =>
  el instanceof HTMLElement &&
  (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

export function useShortcuts(h: ShortcutHandlers) {
  const ref = useRef(h);
  useEffect(() => {
    ref.current = h;
  });
  useEffect(() => {
    let gAt = 0;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && !e.altKey && (k === 'k' || k === 'j')) {
        e.preventDefault();
        if (k === 'k') ref.current.palette();
        else ref.current.copilot();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
      if (k === 'g') {
        gAt = Date.now();
        return;
      }
      if (Date.now() - gAt < 1000 && (k === 'l' || k === 'w' || k === 't')) {
        gAt = 0;
        e.preventDefault();
        ref.current.go(k === 'l' ? 'lots' : k === 'w' ? 'mywork' : 'trace');
        return;
      }
      if (e.key === '?' || (e.key === '/' && e.shiftKey)) {
        e.preventDefault();
        ref.current.help();
      } else if (e.key === '[') {
        e.preventDefault();
        ref.current.sidebar();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, []);
}
