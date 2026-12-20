'use client';

// Starter My Work content for the shell (P55): greeting by time of day, the "{n} things" line, and one
// card per section with its count. Screen 06 replaces the body with the full queue.
import { useTranslations } from 'next-intl';

import { EmptyState } from '@/components/states/EmptyState';
import { QueryBoundary } from '@/components/states/QueryBoundary';
import { CardSkeleton } from '@/components/states/Skeletons';
import { Card, CardHeader } from '@/components/ui/card';
import { useMyWork } from '@/features/notifications/hooks';
import { useMe } from '@/features/org/hooks';
import { Link } from '@/lib/i18n/navigation';

import { PageHeader } from './PageHeader';

const greetingKey = (h: number) => (h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening');
const istHour = () =>
  Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(new Date()),
  );

export function MyWorkStarter() {
  const t = useTranslations('mywork');
  const me = useMe();
  const q = useMyWork();
  const sections = (q.data?.sections ?? []).filter((s) => s.count > 0);
  const total = sections.reduce((a, s) => a + s.count, 0);
  const first = (me.data?.user.name ?? '').split(/\s+/)[0] ?? '';

  return (
    <>
      <PageHeader
        kicker={t('kicker')}
        title={t(`greeting.${greetingKey(istHour())}`, { name: first })}
        description={q.data ? t('summary', { count: total, n: String(total) }) : undefined}
      />
      <QueryBoundary
        query={q}
        skeleton={
          <div className="grid gap-[16px] lg:grid-cols-2">
            <CardSkeleton />
            <CardSkeleton />
          </div>
        }
      >
        {sections.length === 0 ? (
          <EmptyState sketch="empty-root" title={t('empty.title')} />
        ) : (
          <div className="grid gap-[16px] lg:grid-cols-2">
            {sections.map((s) => (
              <Card key={s.key}>
                <CardHeader
                  title={
                    t.has(`sections.${s.key}` as never) ? t(`sections.${s.key}` as never) : s.key
                  }
                  aside={
                    <span className="tnum grid h-[22px] min-w-[22px] place-items-center rounded-pill bg-lime px-[6px] font-mono text-[11px] text-ink">
                      {String(s.count)}
                    </span>
                  }
                />
                <ul className="flex flex-col">
                  {s.items.slice(0, 5).map((i) => (
                    <li key={i.id} className="border-t border-divider first:border-t-0">
                      <Link
                        href={i.href}
                        className="flex items-center gap-[8px] py-[10px] hover:text-fg"
                      >
                        {i.code && <span className="font-mono text-text-xs text-fg">{i.code}</span>}
                        <span className="min-w-0 flex-1 truncate text-text-sm text-fg">
                          {i.title}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        )}
      </QueryBoundary>
    </>
  );
}
