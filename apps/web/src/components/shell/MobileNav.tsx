'use client';

// Below 768 px (screen 00 §7): a left drawer with the sidebar, and a 56 px bottom nav — My Work, Lots,
// the Copilot orb in the centre, Notifications, More (opens the drawer).
import { Bell, Boxes, Inbox, Menu, Mic } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Link, usePathname } from '@/lib/i18n/navigation';
import { cn } from '@/lib/utils';

import { activeNavKey } from './nav';

export function BottomNav({ onCopilot, onMore }: { onCopilot: () => void; onMore: () => void }) {
  const t = useTranslations('shell');
  const active = activeNavKey(usePathname());
  const item = (key: 'mywork' | 'lots' | 'notifications', href: string, Icon: typeof Inbox) => (
    <Link
      href={href}
      aria-current={active === key ? 'page' : undefined}
      className={cn(
        'flex min-h-[44px] flex-1 flex-col items-center justify-center gap-[2px] text-[11px]',
        active === key ? 'text-fg' : 'text-fg-muted',
      )}
    >
      <Icon aria-hidden className="size-[20px]" />
      {t(`nav.items.${key}`)}
    </Link>
  );
  return (
    <nav
      aria-label={t('nav.label')}
      className="fixed inset-x-0 bottom-0 z-40 flex h-[56px] items-stretch border-t border-divider bg-bg-card md:hidden"
    >
      {item('mywork', '/app', Inbox)}
      {item('lots', '/app/lots', Boxes)}
      <button
        type="button"
        onClick={onCopilot}
        aria-label={t('copilot')}
        className="flex flex-1 items-center justify-center"
      >
        <span className="grid size-[44px] -translate-y-[10px] place-items-center rounded-pill bg-ink text-lime shadow-2">
          <Mic aria-hidden className="size-[20px]" />
        </span>
      </button>
      {item('notifications', '/app/notifications', Bell)}
      <button
        type="button"
        onClick={onMore}
        className="flex min-h-[44px] flex-1 flex-col items-center justify-center gap-[2px] text-[11px] text-fg-muted"
      >
        <Menu aria-hidden className="size-[20px]" />
        {t('nav.items.more')}
      </button>
    </nav>
  );
}
