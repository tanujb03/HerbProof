'use client';

// QA reviews (screen 19, `/app/qa/reviews`): summary strip (Awaiting review · Open · Decided this
// month · Failing · Waiting for a decision), tabs All / Awaiting / Open / Decided with counts
// (`?tab=`), table Review (or —) · Lot · Under review · Verdict (PASS/FAIL/INCOMPLETE in ok/bad/
// warn fg) · Status · action, and the v1.3 preview rail. Rows awaiting a review are lots with signed
// results nobody has reviewed yet: "Open review" runs qa.openReview and opens the dossier. R13: the
// lot's creators can't open or decide it; their actions are disabled with the reason as a tooltip,
// and the note under the table explains it. Counts come from `qa.summary`, so each tab's count is
// what it lists.
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';

import { DataTable } from '@/components/domain/DataTable';
import { Notice } from '@/components/domain/Notice';
import { PreviewRail } from '@/components/domain/PreviewRail';
import { ReadoutStrip } from '@/components/domain/ReadoutStrip';
import { SpecimenChip } from '@/components/domain/SpecimenChip';
import { StatusBadge } from '@/components/domain/StatusBadge';
import { TabLabel } from '@/components/domain/TabLabel';
import { PageHeader } from '@/components/shell/PageHeader';
import { useActiveMembership } from '@/components/shell/useActiveMembership';
import { EmptyState } from '@/components/states/EmptyState';
import { QueryBoundary } from '@/components/states/QueryBoundary';
import { TableSkeleton } from '@/components/states/Skeletons';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useApiInfinite, useApiQuery } from '@/lib/api/hooks';
import { useErrorText } from '@/lib/api/useErrorText';
import { formatDate, formatStamp } from '@/lib/format/date';
import { formatKg } from '@/lib/format/qty';
import { Link, usePathname, useRouter } from '@/lib/i18n/navigation';
import { notify } from '@/lib/toast';
import { useMasterDetail } from '@/lib/useMasterDetail';
import { cn } from '@/lib/utils';

import { useQaCommand } from './hooks';

import type { QaQueueRow } from '@herbproof/shared';
import type { ColumnDef } from '@tanstack/react-table';

const TABS = ['all', 'awaiting', 'open', 'decided'] as const;
type Tab = (typeof TABS)[number];

export const reviewHref = (id: string) => `/app/qa/reviews/${encodeURIComponent(id)}`;

const VERDICT_FG = { PASS: 'text-ok-fg', FAIL: 'text-bad-fg', INCOMPLETE: 'text-warn-fg' } as const;

export function QaReviewsPage() {
  const t = useTranslations('qa.list');
  const tShell = useTranslations('shell');
  const tStatus = useTranslations('status');
  const tDisp = useTranslations('disposition');
  const tTable = useTranslations('dataTable');
  const tCommon = useTranslations('common');
  const errorText = useErrorText();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const asked = params.get('tab') as Tab | null;
  const tab: Tab = asked && TABS.includes(asked) ? asked : 'all';
  const { membership, ready } = useActiveMembership();
  const isQa = (membership?.roles ?? []).includes('QA_MANAGER');
  const summary = useApiQuery('qa.summary', {}, { enabled: ready });
  const q = useApiInfinite('qa.queue', { tab, limit: 12 }, { enabled: ready });
  const rows = q.items as QaQueueRow[];
  const total = (q.data?.pages[0] as { total?: number } | undefined)?.total;
  const { ref: listArea, wide } = useMasterDetail(900);
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const preview = rows.find((r) => r.key === previewKey) ?? rows[0] ?? null;
  const openReview = useQaCommand('qa.openReview');

  const doOpen = (r: QaQueueRow) => {
    openReview.mutate(
      { lotId: r.lot.id, specVersionId: r.specVersion.id },
      {
        onSuccess: (res) => {
          notify.success(t('opened', { code: res.data.code }));
          router.push(reviewHref(res.data.id));
        },
        onError: (e) => {
          const { text, code } = errorText(e);
          notify.error(text, code, tCommon('copyCode'));
        },
      },
    );
  };

  const verdict = (r: QaQueueRow) =>
    r.verdict ? (
      <span className={cn('font-medium', VERDICT_FG[r.verdict])}>
        {tStatus(`verdict.${r.verdict}`)}
      </span>
    ) : (
      <span className="text-fg-faint">—</span>
    );

  const quarantineOutcome = (r: QaQueueRow) =>
    r.kind === 'QUARANTINE' && r.state === 'DECIDED'
      ? r.lot.status === 'REJECTED'
        ? t('rail.rejected')
        : t('rail.released')
      : null;
  const outcome = (r: QaQueueRow) =>
    quarantineOutcome(r) ??
    (r.outcome.length
      ? r.outcome.map((o) => `${tDisp(o.kind)} ${formatKg(o.qtyG)}`).join(' · ')
      : '—');

  /** R13 wrapper: a disabled action keeps a focusable trigger for its tooltip. */
  const guarded = (r: QaQueueRow, node: ReactNode) =>
    r.viewerIsCreator ? (
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={0} aria-describedby={`r13-${r.key}`}>
            {node}
          </span>
        </TooltipTrigger>
        <TooltipContent id={`r13-${r.key}`}>{t('r13')}</TooltipContent>
      </Tooltip>
    ) : (
      node
    );

  const action = (r: QaQueueRow, size: 'sm' | 'md' = 'sm') =>
    r.review ? (
      <Button size={size} variant={size === 'sm' ? 'ghost' : 'secondary'} asChild>
        <Link
          href={reviewHref(r.review.id)}
          onClick={(e) => {
            e.stopPropagation();
          }}
        >
          {t('openDossier')}
        </Link>
      </Button>
    ) : isQa ? (
      guarded(
        r,
        <Button
          size={size}
          disabled={r.viewerIsCreator}
          loading={openReview.isPending && openReview.variables.lotId === r.lot.id}
          onClick={(e) => {
            e.stopPropagation();
            doOpen(r);
          }}
        >
          {t('openReview')}
        </Button>,
      )
    ) : null;

  const open = (r: QaQueueRow) => {
    if (r.review) router.push(reviewHref(r.review.id));
  };

  const columns: ColumnDef<QaQueueRow>[] = [
    {
      id: 'code',
      meta: { width: '150px' },
      header: () => t('columns.review'),
      cell: ({ row }) =>
        row.original.review ? (
          <span className="font-mono text-[12px] text-fg">{row.original.review.code}</span>
        ) : (
          <span className="text-fg-faint">{t('noCode')}</span>
        ),
    },
    {
      id: 'lot',
      header: () => t('columns.lot'),
      cell: ({ row }) => (
        <span className="flex min-w-0 items-center gap-[10px]">
          <SpecimenChip code={row.original.lot.code ?? '—'} href={null} />
          <span className="min-w-0 truncate text-text-xs text-fg-muted max-xl:hidden">
            {row.original.lot.commonName ?? row.original.lot.botanicalName}
          </span>
        </span>
      ),
    },
    {
      id: 'qty',
      meta: { width: '130px', numeric: true },
      header: () => t('columns.underReview'),
      cell: ({ row }) => (
        <span className="tnum font-mono text-[12px] text-fg">
          {formatKg(row.original.qtyUnderReview.qtyG)}
        </span>
      ),
    },
    {
      id: 'verdict',
      meta: { width: '120px' },
      header: () => t('columns.verdict'),
      cell: ({ row }) => verdict(row.original),
    },
    {
      id: 'status',
      meta: { width: '170px' },
      header: () => t('columns.status'),
      cell: ({ row }) => <StatusBadge kind="review" value={row.original.state} />,
    },
    {
      id: 'actions',
      meta: { width: '160px' },
      header: () => <span className="sr-only">{t('columns.action')}</span>,
      cell: ({ row }) => <span className="flex justify-end font-sans">{action(row.original)}</span>,
    },
  ];

  const s = summary.data;
  const counts: Record<Tab, number | undefined> = {
    all: s ? s.awaiting + s.open + s.decided : undefined,
    awaiting: s?.awaiting,
    open: s?.open,
    decided: s?.decided,
  };
  const goTab = (v: Tab) => {
    setPreviewKey(null);
    router.replace(`${pathname}${v === 'all' ? '' : `?tab=${v}`}`, { scroll: false });
  };

  return (
    <>
      <PageHeader
        kicker={tShell('kicker.quality')}
        title={t('title')}
        description={t('description')}
      />
      {s && (
        <ReadoutStrip
          className="mb-[16px]"
          size="md"
          label={t('summary.label')}
          items={[
            {
              key: 'awaiting',
              label: t('summary.awaiting'),
              value: (
                <span className={s.awaiting > 0 ? 'text-warn-fg' : undefined}>{s.awaiting}</span>
              ),
              onSelect: () => {
                goTab('awaiting');
              },
            },
            {
              key: 'open',
              label: t('summary.open'),
              value: String(s.open),
              animate: 'roll',
              onSelect: () => {
                goTab('open');
              },
            },
            {
              key: 'month',
              label: t('summary.decidedMonth'),
              value: <span className="text-ok-fg">{s.decidedThisMonth}</span>,
            },
            {
              key: 'failing',
              label: t('summary.failing'),
              value: <span className={s.failing > 0 ? 'text-bad-fg' : undefined}>{s.failing}</span>,
            },
            {
              key: 'pending',
              label: t('summary.pending'),
              value: formatKg(s.pending.qtyG).replace(' kg', ''),
              unit: 'kg',
            },
          ]}
        />
      )}
      <Tabs
        value={tab}
        onValueChange={(v) => {
          goTab(v as Tab);
        }}
        className="mb-[16px]"
      >
        <TabsList aria-label={t('title')} className="max-w-full overflow-x-auto overflow-y-hidden">
          {TABS.map((k) => (
            <TabsTrigger key={k} value={k}>
              <TabLabel label={t(`tabs.${k}`)} count={counts[k]} />
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <QueryBoundary
        query={q}
        skeleton={
          <TableSkeleton rows={8} widths={['150px', '30%', '130px', '120px', '170px', '160px']} />
        }
      >
        {rows.length === 0 ? (
          <EmptyState sketch="empty-leaf" title={t('empty')} />
        ) : (
          <>
            <div ref={listArea} className="flex items-start gap-[16px] max-md:hidden">
              <DataTable
                className="min-w-0 flex-[3]"
                caption={t('title')}
                data={rows}
                columns={columns}
                getRowId={(x) => x.key}
                selectedId={wide ? (preview?.key ?? null) : null}
                hiddenColumns={wide ? ['actions'] : []}
                onRowClick={(x) => {
                  if (wide) setPreviewKey(x.key);
                  else open(x);
                }}
                onRowOpen={wide ? open : undefined}
                hasMore={q.hasNextPage}
                onLoadMore={() => void q.fetchNextPage()}
                loadingMore={q.isFetchingNextPage}
                total={total}
              />
              {wide && preview && (
                <div className="w-[340px] shrink-0 self-stretch">
                  <PreviewRail
                    id={preview.key}
                    label={t('rail.label')}
                    code={preview.review?.code ?? t('rail.awaiting')}
                    status={<StatusBadge kind="review" value={preview.state} />}
                    context={
                      <>
                        {preview.lot.commonName && <>{preview.lot.commonName} · </>}
                        <i>{preview.lot.botanicalName}</i> · {preview.lot.code ?? '—'}
                        {preview.kind === 'QUARANTINE' && <> · {t('quarantineKind')}</>}
                      </>
                    }
                    rows={[
                      {
                        label: t('rail.underReview'),
                        value: formatKg(preview.qtyUnderReview.qtyG),
                      },
                      { label: t('rail.verdict'), value: verdict(preview) },
                      {
                        label: t('rail.spec'),
                        value: `${preview.specVersion.specName} · v${String(preview.specVersion.version)}`,
                      },
                      {
                        label: t('rail.order'),
                        value: preview.testOrder
                          ? `${preview.testOrder.code} · ${preview.testOrder.labName}`
                          : '—',
                      },
                      {
                        label: t('rail.signed'),
                        value: preview.signedAt ? formatStamp(preview.signedAt) : '—',
                      },
                      ...(preview.decidedAt
                        ? [
                            { label: t('rail.decided'), value: formatStamp(preview.decidedAt) },
                            { label: t('rail.outcome'), value: outcome(preview) },
                          ]
                        : []),
                    ]}
                    note={
                      preview.viewerIsCreator
                        ? t('r13')
                        : preview.state === 'AWAITING'
                          ? t('rail.awaitingNote')
                          : preview.kind === 'QUARANTINE' && preview.state === 'OPEN'
                            ? t('rail.quarantineNote')
                            : undefined
                    }
                    actions={action(preview, 'md')}
                    keysHint={t('rail.keys')}
                  />
                </div>
              )}
            </div>
            <ul className="flex flex-col gap-[8px] md:hidden">
              {rows.map((r) => (
                <li
                  key={r.key}
                  className="flex flex-col gap-[6px] rounded-md border border-border bg-bg-card p-[12px]"
                >
                  <span className="flex items-center justify-between gap-[8px]">
                    <span className="font-mono text-[12px] text-fg">
                      {r.review?.code ?? t('noCode')}
                    </span>
                    <StatusBadge kind="review" value={r.state} />
                  </span>
                  <span className="flex items-center justify-between gap-[8px]">
                    <SpecimenChip code={r.lot.code ?? '—'} href={null} />
                    <span className="tnum font-mono text-[12px] text-fg">
                      {formatKg(r.qtyUnderReview.qtyG)}
                    </span>
                  </span>
                  <span className="flex items-center justify-between gap-[8px] text-text-xs">
                    <span className="truncate text-fg-muted">
                      {r.lot.commonName ?? r.lot.botanicalName} ·{' '}
                      {r.signedAt ? formatDate(r.signedAt) : '—'}
                    </span>
                    {verdict(r)}
                  </span>
                  <span className="flex justify-end gap-[6px]">{action(r)}</span>
                </li>
              ))}
              {q.hasNextPage && (
                <Button
                  variant="secondary"
                  loading={q.isFetchingNextPage}
                  onClick={() => void q.fetchNextPage()}
                >
                  {tTable('loadMore')}
                </Button>
              )}
            </ul>
            <Notice tone="info" className="mt-[16px]">
              {t('r13')}
            </Notice>
          </>
        )}
      </QueryBoundary>
    </>
  );
}
