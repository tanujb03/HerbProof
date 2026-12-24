'use client';

// My Work (screen 06, `/app`): greeting by time (IST), "{n} things need you today", the readout strip
// (first 4 sections' counts; click → scroll to the section), the investigation banner, then one card
// per section in role order (the API merges and de-duplicates multi-role sections) with up to 5 rows
// and "View all →". Empty state per role; skeleton while loading. The greeting focuses in (MI-03
// via PageHeader); counts roll from 0 on the first visit of the session (MI-02); rows MI-09.
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { AlertBanner } from '@/components/domain/AlertBanner';
import { QueueRow } from '@/components/domain/QueueRow';
import { ReadoutStrip } from '@/components/domain/ReadoutStrip';
import { SpecimenThumb } from '@/components/domain/SpecimenThumb';
import { FadeUp } from '@/components/motion/FadeUp';
import { PageHeader, type HeaderReadout } from '@/components/shell/PageHeader';
import { useActiveMembership } from '@/components/shell/useActiveMembership';
import { EmptyState } from '@/components/states/EmptyState';
import { QueryBoundary } from '@/components/states/QueryBoundary';
import { SkeletonBlock } from '@/components/states/Skeletons';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { useMyWork } from '@/features/notifications/hooks';
import { useApiQuery } from '@/lib/api/hooks';
import { formatAge, formatDate, formatStamp } from '@/lib/format/date';
import { formatKg } from '@/lib/format/qty';
import { Link } from '@/lib/i18n/navigation';
import { todayInIndia, type Role } from '@herbproof/shared';

const greetingKey = (h: number) => (h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening');
const istHour = () =>
  Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(new Date()),
  );

/** "View all →" destinations per section (screens built later land on the in-app 404 until then). */
export const VIEW_ALL: Record<string, string> = {
  draft_lots: '/app/lots?status=DRAFT',
  incoming_transfers: '/app/transfers?direction=in',
  recently_submitted: '/app/lots',
  lots_ready_to_process: '/app/lots?status=ACTIVE',
  samples_to_send: '/app/samples',
  orders_awaiting_lab: '/app/lab/orders',
  lab_new_orders: '/app/lab/orders?status=REQUESTED',
  lab_in_progress: '/app/lab/orders?status=IN_PROGRESS',
  lab_returned_to_me: '/app/lab/orders?status=RETURNED',
  awaiting_my_signature: '/app/lab/signoff',
  amendments_in_progress: '/app/lab/signoff',
  qa_reviews_open: '/app/qa',
  signed_results_without_review: '/app/qa',
  open_investigations: '/app/trace',
  affected_own_stock: '/app/trace',
  quarantined_lots: '/app/lots?status=QUARANTINED',
  pending_invites: '/app/settings/members',
  partner_requests: '/app/settings/partners',
  specs_in_draft: '/app/catalog/specs',
};

const sectionId = (key: string) => `mywork-${key}`;
const ROLL_KEY = 'hp.mywork.rolled';

/** MI-02 on the first visit of the session only: start at "0" and roll to the real count. */
function useFirstVisitRoll(ready: boolean): boolean {
  const [rolling, setRolling] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!ready || done) return;
    let first: boolean;
    try {
      first = sessionStorage.getItem(ROLL_KEY) === null;
      sessionStorage.setItem(ROLL_KEY, '1');
    } catch {
      first = false;
    }
    if (!first) return;
    const raf = requestAnimationFrame(() => {
      setRolling(true);
      requestAnimationFrame(() => {
        setRolling(false);
        setDone(true);
      });
    });
    return () => {
      cancelAnimationFrame(raf);
    };
  }, [ready, done]);
  return rolling;
}

export function MyWorkPage() {
  const t = useTranslations('mywork');
  const { me, membership } = useActiveMembership();
  const q = useMyWork();
  const sections = (q.data?.sections ?? []).filter((s) => s.count > 0);
  const total = sections.reduce((a, s) => a + s.count, 0);
  const first = (me.data?.user.name ?? '').split(/\s+/)[0] ?? '';
  const rollingFromZero = useFirstVisitRoll(q.data !== undefined);
  const sectionTitle = (key: string) =>
    t.has(`sections.${key}` as never) ? t(`sections.${key}` as never) : key;
  const banner = q.data?.investigationBanner ?? null;
  const strip = (q.data?.sections ?? []).slice(0, 4);
  // Header readouts (shell §5): real data only.
  const summary = useApiQuery('lot.summary', {});
  const today = todayInIndia();
  const dueToday = (q.data?.sections ?? [])
    .flatMap((s) => s.items)
    .filter((i) => i.dueAt !== null && todayInIndia(new Date(i.dueAt)) === today).length;
  const readouts: HeaderReadout[] = [
    ...(summary.data
      ? [
          { key: 'held', label: t('header.held'), value: formatKg(summary.data.onHandG) },
          {
            key: 'flagged',
            label: t('header.flagged'),
            value: t('header.lots', {
              count: summary.data.flagged,
              n: String(summary.data.flagged),
            }),
            alert: summary.data.flagged > 0,
          },
        ]
      : []),
    ...(q.data ? [{ key: 'due', label: t('header.dueToday'), value: String(dueToday) }] : []),
  ];

  return (
    <>
      <PageHeader
        kicker={t('kicker')}
        thumbnail={<SpecimenThumb flagged={banner !== null} />}
        readouts={readouts}
        title={t(`greeting.${greetingKey(istHour())}`, { name: first })}
        description={q.data ? t('summary', { count: total, n: String(total) }) : undefined}
      />
      <QueryBoundary query={q} skeleton={<MyWorkSkeleton />}>
        <div className="flex flex-col gap-[16px]">
          {strip.length > 0 && (
            <ReadoutStrip
              label={t('readouts')}
              items={strip.map((s) => ({
                key: s.key,
                label: sectionTitle(s.key),
                value: rollingFromZero ? '0' : String(s.count),
                animate: 'roll' as const,
                onSelect:
                  s.count > 0
                    ? () => {
                        document
                          .getElementById(sectionId(s.key))
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }
                    : undefined,
              }))}
            />
          )}
          {banner && (
            <AlertBanner
              variant="investigation"
              action={<Link href={banner.href}>{t('banner.action')}</Link>}
            >
              {t.rich('banner.text', {
                code: banner.lotCode ?? '—',
                org: banner.raisedByOrgName,
                date: formatDate(banner.since),
                b: (chunks) => <strong className="font-semibold">{chunks}</strong>,
              })}
            </AlertBanner>
          )}
          {sections.length === 0 ? (
            <Card>
              <EmptyState
                sketch="empty-root"
                title={t('empty.title')}
                action={<RoleAction roles={membership?.roles ?? []} />}
              />
            </Card>
          ) : (
            sections.map((s, i) => (
              <FadeUp key={s.key} index={i}>
                <Card id={sectionId(s.key)} className="scroll-mt-[80px] p-0 sm:p-0">
                  <CardHeader
                    className="px-[16px] pt-[14px]"
                    title={
                      <span className="inline-flex items-center gap-[8px]">
                        {sectionTitle(s.key)}
                        <span className="tnum grid h-[20px] min-w-[20px] place-items-center rounded-pill bg-lime px-[6px] font-mono text-[11px] text-ink">
                          {String(s.count)}
                        </span>
                      </span>
                    }
                    aside={
                      VIEW_ALL[s.key] ? (
                        <Link
                          href={VIEW_ALL[s.key] ?? '/app'}
                          className="text-text-sm text-fg-muted hover:text-fg"
                        >
                          {t('viewAll')}
                        </Link>
                      ) : undefined
                    }
                  />
                  <ul className="flex flex-col pb-[4px]">
                    {s.items.slice(0, 5).map((item) => (
                      <QueueRow
                        key={item.id}
                        kind={item.kind}
                        code={item.code}
                        title={item.title}
                        botanical={item.botanicalName ?? null}
                        subtitle={item.subtitle}
                        status={item.status}
                        age={formatAge(item.at)}
                        ageTitle={formatStamp(item.at)}
                        href={item.href}
                        investigating={item.kind === 'FLAG'}
                      />
                    ))}
                  </ul>
                </Card>
              </FadeUp>
            ))
          )}
        </div>
      </QueryBoundary>
    </>
  );
}

function RoleAction({ roles }: { roles: readonly Role[] }) {
  const t = useTranslations('mywork.empty');
  if (roles.includes('COLLECTOR') || roles.includes('PROCESSOR'))
    return (
      <Button asChild>
        <Link href="/app/lots/new">{t('recordHarvest')}</Link>
      </Button>
    );
  if (roles.includes('LAB_TECH') || roles.includes('LAB_SIGNATORY'))
    return (
      <Button asChild variant="secondary">
        <Link href="/app/lab/orders">{t('viewOrders')}</Link>
      </Button>
    );
  return null;
}

function MyWorkSkeleton() {
  return (
    <div className="flex flex-col gap-[16px]" aria-busy>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex flex-col gap-[8px] bg-bg-card px-[16px] py-[14px]">
            <SkeletonBlock className="h-[10px] w-[60%]" />
            <SkeletonBlock className="h-[28px] w-[40%]" />
          </div>
        ))}
      </div>
      {[0, 1].map((c) => (
        <div key={c} className="rounded-md border border-border bg-bg-card px-[16px] py-[14px]">
          <SkeletonBlock className="mb-[16px] h-[16px] w-[180px]" />
          {[0, 1, 2].map((r) => (
            <div key={r} className="flex h-[52px] items-center gap-[12px] border-t border-divider">
              <SkeletonBlock className="size-[18px]" />
              <SkeletonBlock className="h-[12px] w-[120px]" />
              <SkeletonBlock className="h-[12px] flex-1" />
              <SkeletonBlock className="h-[20px] w-[72px]" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
