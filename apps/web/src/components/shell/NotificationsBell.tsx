'use client';

// Bell (screen 00 §3): ghost icon button with an 8 px saffron dot when anything is unread; a popover
// with the 5 latest and "View all".
import { Bell } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useNotifications } from '@/features/notifications/hooks';
import { formatAge } from '@/lib/format/date';
import { Link } from '@/lib/i18n/navigation';
import { cn } from '@/lib/utils';

const codeOf = (p: Record<string, unknown>) =>
  [p.lotCode, p.code, p.rootCode, p.review].find((v): v is string => typeof v === 'string') ?? '';

export function NotificationsBell() {
  const t = useTranslations('shell.notifications');
  const [open, setOpen] = useState(false);
  const q = useNotifications({ limit: 5 });
  const unread = q.data?.unread ?? 0;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={unread > 0 ? `${t('label')} · ${t('unread')}` : t('label')}
          className="relative"
        >
          <Bell />
          {unread > 0 && (
            <span
              aria-hidden
              data-testid="bell-dot"
              className="absolute right-[8px] top-[8px] size-[8px] rounded-pill bg-saffron"
            />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[340px] p-0">
        <p className="border-b border-divider px-[12px] py-[10px] font-mono text-[11px] uppercase tracking-[0.08em] text-fg-muted">
          {t('label')}
        </p>
        {(q.data?.items.length ?? 0) === 0 ? (
          <p className="px-[12px] py-[16px] text-text-sm text-fg-muted">{t('empty')}</p>
        ) : (
          <ul>
            {q.data?.items.map((n) => {
              const key = `types.${n.type}` as const;
              const code = codeOf(n.payload);
              // Types are open-ended (new notification kinds may arrive before their label).
              const tr = t as unknown as (k: string, v: { code: string }) => string;
              const title = t.has(key as never) ? tr(key, { code }) : t('types.other', { code });
              const link =
                typeof n.payload.link === 'string' ? n.payload.link : '/app/notifications';
              return (
                <li key={n.id}>
                  <Link
                    href={link}
                    onClick={() => {
                      setOpen(false);
                    }}
                    className={cn(
                      'flex items-start gap-[8px] border-b border-divider px-[12px] py-[10px] hover:bg-bg-canvas',
                      !n.read && 'bg-inv-bg',
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        'mt-[6px] size-[6px] shrink-0 rounded-pill',
                        n.read ? 'bg-transparent' : 'bg-saffron',
                      )}
                    />
                    <span className="min-w-0 flex-1 text-text-sm text-fg">{title}</span>
                    <span className="tnum shrink-0 font-mono text-[11px] text-fg-muted">
                      {formatAge(n.createdAt)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <Link
          href="/app/notifications"
          onClick={() => {
            setOpen(false);
          }}
          className="block px-[12px] py-[10px] text-center text-text-sm text-fg hover:bg-bg-canvas"
        >
          {t('viewAll')}
        </Link>
      </PopoverContent>
    </Popover>
  );
}
