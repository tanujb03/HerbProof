'use client';

// The Copilot's floating bar slot (screen 30 §2 layout; behaviour arrives in P77): bottom-centre,
// 680 px max, 56 px pill on bg-card. ⌘J focuses the input. Nothing is sent yet.
// Shell §5 (v1.4): centred on the content area, not the window (it starts after the sidebar), and
// pages end with 112 px of bottom padding (phones: bar + bottom nav + 16 px) so nothing hides behind it.
import { Maximize2, Mic } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';

export const COPILOT_INPUT_ID = 'copilot-input';

export function CopilotDockSlot({ sidebarCollapsed = false }: { sidebarCollapsed?: boolean }) {
  const t = useTranslations('copilot.bar');
  return (
    <div
      // globals.css lifts toasts above the bar while it is on the page (--toast-bottom).
      data-copilot-dock=""
      className={cn(
        'pointer-events-none fixed inset-x-0 bottom-[76px] z-40 flex justify-center px-[16px] md:bottom-[20px]',
        sidebarCollapsed
          ? 'md:left-[var(--layout-sidebar-collapsed)]'
          : 'md:left-[var(--layout-sidebar)]',
      )}
    >
      <form
        role="search"
        aria-label={t('label')}
        onSubmit={(e) => {
          e.preventDefault();
        }}
        className="pointer-events-auto flex h-[56px] w-full max-w-[680px] items-center gap-[10px] rounded-pill border border-border bg-bg-card pl-[8px] pr-[12px] shadow-3 max-md:pl-[16px]"
      >
        {/* Phones have the bottom nav's centre mic: one mic button per screen. */}
        <span
          aria-hidden
          className="grid size-[40px] shrink-0 place-items-center rounded-pill bg-ink text-lime max-md:hidden"
        >
          <Mic className="size-[18px]" />
        </span>
        <label htmlFor={COPILOT_INPUT_ID} className="sr-only">
          {t('label')}
        </label>
        <input
          id={COPILOT_INPUT_ID}
          autoComplete="off"
          placeholder={t('placeholder')}
          className="h-full min-w-0 flex-1 bg-transparent text-text-base text-fg placeholder:text-fg-muted/80 focus-visible:outline-none"
        />
        <kbd className="hidden rounded-sm border border-border px-[6px] py-[2px] font-mono text-text-2xs text-fg-muted sm:inline">
          {t('shortcut')}
        </kbd>
        <button
          type="button"
          disabled
          aria-label={t('expand')}
          className="grid size-[32px] place-items-center rounded-pill text-fg-muted disabled:opacity-60"
        >
          <Maximize2 aria-hidden className="size-[16px]" />
        </button>
      </form>
    </div>
  );
}
