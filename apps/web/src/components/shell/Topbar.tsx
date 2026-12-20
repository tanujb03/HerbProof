'use client';

// Top bar (screen 00 §3): breadcrumb · ⌘K search trigger · EN|हि|म · bell · avatar. 56 px, hairline
// bottom. Mobile: hamburger, icon-only search.
import { Menu, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

import { Breadcrumbs } from './breadcrumbs';
import { LanguageSwitch } from './LanguageSwitch';
import { NotificationsBell } from './NotificationsBell';

import type { ReactNode } from 'react';

export function Topbar({
  onOpenPalette,
  onOpenDrawer,
  account,
}: {
  onOpenPalette: () => void;
  onOpenDrawer: () => void;
  account: ReactNode;
}) {
  const t = useTranslations('shell');
  return (
    <header className="sticky top-0 z-30 flex h-[var(--layout-topbar)] shrink-0 items-center gap-[12px] border-b border-divider bg-bg-canvas px-[16px] md:px-[24px]">
      <Button
        variant="ghost"
        size="icon"
        className="md:hidden"
        aria-label={t('nav.openMenu')}
        onClick={onOpenDrawer}
      >
        <Menu />
      </Button>
      <div className="min-w-0 flex-1">
        <Breadcrumbs />
      </div>
      <button
        type="button"
        onClick={onOpenPalette}
        aria-label={t('search.label')}
        aria-keyshortcuts="Meta+K Control+K"
        className="hidden h-[32px] w-[280px] items-center gap-[8px] rounded-sm border border-border bg-bg-card px-[10px] text-left text-text-sm text-fg-muted hover:border-fg/40 lg:flex"
      >
        <Search aria-hidden className="size-[16px]" />
        <span className="flex-1 truncate">{t('search.trigger')}</span>
        <kbd className="rounded-sm border border-border px-[5px] font-mono text-text-2xs">⌘K</kbd>
      </button>
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        aria-label={t('search.label')}
        onClick={onOpenPalette}
      >
        <Search />
      </Button>
      <LanguageSwitch className="hidden sm:flex" />
      <NotificationsBell />
      {account}
    </header>
  );
}
