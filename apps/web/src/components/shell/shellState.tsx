'use client';

// Shell UI state: sidebar collapse (persisted), the command palette, the shortcuts dialog and the
// mobile drawer. One small context; pages never touch it.
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

const COLLAPSE_KEY = 'hp.sidebar';

interface ShellState {
  collapsed: boolean;
  toggleCollapsed: () => void;
  paletteOpen: boolean;
  setPaletteOpen: (open: boolean) => void;
  shortcutsOpen: boolean;
  setShortcutsOpen: (open: boolean) => void;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
}

const Ctx = createContext<ShellState | null>(null);

/** Below 1280 px the sidebar starts collapsed unless the user chose otherwise. */
function readCollapsed(): boolean {
  try {
    const stored = window.localStorage.getItem(COLLAPSE_KEY);
    if (stored !== null) return stored === '1';
  } catch {
    /* ignore */
  }
  return window.matchMedia('(max-width: 1279px)').matches;
}

const noop = () => () => undefined;

export function ShellStateProvider({ children }: { children: ReactNode }) {
  const initial = useSyncExternalStore(noop, readCollapsed, () => false);
  const [override, setOverride] = useState<boolean | null>(null);
  const collapsed = override ?? initial;
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const toggleCollapsed = useCallback(() => {
    setOverride((prev) => {
      const next = !(prev ?? initial);
      try {
        window.localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
      } catch {
        /* ignore */
      }
      return next;
    });
  }, [initial]);

  const value = useMemo(
    () => ({
      collapsed,
      toggleCollapsed,
      paletteOpen,
      setPaletteOpen,
      shortcutsOpen,
      setShortcutsOpen,
      drawerOpen,
      setDrawerOpen,
    }),
    [collapsed, toggleCollapsed, paletteOpen, shortcutsOpen, drawerOpen],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useShell(): ShellState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useShell outside ShellStateProvider');
  return v;
}
