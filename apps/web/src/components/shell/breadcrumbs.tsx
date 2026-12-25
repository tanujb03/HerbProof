'use client';

// Breadcrumbs (screen 00 §3): derived from the path (nav labels for known sections, raw codes for
// records), and a page can replace them with `useBreadcrumbs([...])`.
import { useTranslations } from 'next-intl';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { Link, usePathname } from '@/lib/i18n/navigation';

import { NAV } from './nav';

export interface Crumb {
  label: string;
  href?: string;
}

const Ctx = createContext<{
  override: Crumb[] | null;
  setOverride: (c: Crumb[] | null) => void;
} | null>(null);

export function BreadcrumbsProvider({ children }: { children: ReactNode }) {
  const [override, setOverride] = useState<Crumb[] | null>(null);
  return <Ctx.Provider value={{ override, setOverride }}>{children}</Ctx.Provider>;
}

/** Pages call this to set their own trail (e.g. `Lots / LOT-2026-000123 / Lab`). */
export function useBreadcrumbs(crumbs: Crumb[]) {
  const ctx = useContext(Ctx);
  const key = JSON.stringify(crumbs);
  useEffect(() => {
    ctx?.setOverride(JSON.parse(key) as Crumb[]);
    return () => ctx?.setOverride(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

/** Settings tabs have their own labels (the page sets them too, but only after its first render). */
const SETTINGS_TABS = ['org', 'members', 'partners', 'profile'];
/** A plain word segment (not a code or id) reads as a title: "members" → "Members". */
const title = (seg: string) =>
  /^[a-z][a-z-]*$/.test(seg) ? seg.charAt(0).toUpperCase() + seg.slice(1).replace(/-/g, ' ') : seg;

export function deriveCrumbs(pathname: string, label: (key: string) => string): Crumb[] {
  const parts = pathname.split('/').filter(Boolean);
  if (parts[0] !== 'app') return [];
  if (parts.length === 1) return [{ label: label('shell.nav.items.mywork') }];
  const crumbs: Crumb[] = [];
  let href = '/app';
  for (let i = 1; i < parts.length; i++) {
    href += `/${parts[i] ?? ''}`;
    const nav = NAV.find((n) => n.href === href);
    const seg = decodeURIComponent(parts[i] ?? '');
    const text = nav
      ? label(`shell.nav.items.${nav.key}`)
      : seg === 'new'
        ? label('common.new')
        : seg === 'edit'
          ? label('common.edit')
          : parts[i - 1] === 'settings' && SETTINGS_TABS.includes(seg)
            ? label(`settings.tabs.${seg}`)
            : title(seg);
    // Intermediate segments that aren't pages of their own (e.g. /app/lab) are skipped.
    if (!nav && i < parts.length - 1 && !/[0-9-]/.test(seg)) continue;
    crumbs.push({ label: text, href: i < parts.length - 1 ? href : undefined });
  }
  return crumbs;
}

export function Breadcrumbs() {
  const t = useTranslations();
  const pathname = usePathname();
  const ctx = useContext(Ctx);
  const crumbs = ctx?.override ?? deriveCrumbs(pathname, (k) => t(k as never));
  return (
    <nav aria-label={t('shell.breadcrumb')} className="min-w-0">
      <ol className="flex min-w-0 items-center gap-[6px] text-text-sm">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <li key={`${c.label}-${String(i)}`} className="flex min-w-0 items-center gap-[6px]">
              {i > 0 && (
                <span aria-hidden className="text-fg-faint">
                  /
                </span>
              )}
              {c.href && !last ? (
                <Link href={c.href} className="truncate text-fg-muted hover:text-fg">
                  {c.label}
                </Link>
              ) : (
                <span
                  aria-current={last ? 'page' : undefined}
                  className="truncate font-medium text-fg"
                >
                  {c.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
