'use client';

// Lab orders queue (screen 16, `/app/lab/orders`): summary strip (New · In progress · Returned ·
// Signed this week · Median turnaround), tabs All / New / In progress / Returned / Signed with counts
// (`?tab=`), table Order · Lot · Panel + pinned spec · From · Status · Date · actions (Accept /
// Reject on New; Open / Continue otherwise), and the v1.3 preview rail. Reject asks for a reason of
// at least 10 characters. Counts come from `testOrder.summary`, so each tab's count is what it lists.
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { DataTable } from '@/components/domain/DataTable';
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
import { useApiInfinite, useApiQuery } from '@/lib/api/hooks';
import { useErrorText } from '@/lib/api/useErrorText';
import { formatDate, formatStamp } from '@/lib/format/date';
import { Link, usePathname, useRouter } from '@/lib/i18n/navigation';
import { notify } from '@/lib/toast';
import { useMasterDetail } from '@/lib/useMasterDetail';

import { useLabCommand } from './hooks';
import { ReasonDialog } from './ReasonDialog';

import type { Role, TestOrderDTO } from '@herbproof/shared';
import type { ColumnDef } from '@tanstack/react-table';

const TABS = ['all', 'new', 'in_progress', 'returned', 'signed'] as const;
type Tab = (typeof TABS)[number];
const DECIDERS: readonly Role[] = ['LAB_TECH', 'LAB_SIGNATORY'];

export const orderHref = (
  o: Pick<TestOrderDTO, 'code' | 'status' | 'latestResultSet'>,
  roles: readonly Role[],
) =>
  // A first submission (order SUBMITTED) or a submitted amendment (order stays SIGNED).
  (o.status === 'SUBMITTED' || o.latestResultSet?.status === 'SUBMITTED') &&
  roles.includes('LAB_SIGNATORY') &&
  !roles.includes('LAB_TECH')
    ? `/app/lab/signoff/${encodeURIComponent(o.code)}`
    : `/app/lab/orders/${encodeURIComponent(o.code)}`;

/** "Physical · Mfr X spec v2" — the panel is the spec name; the pinned version follows it. */
export const panelLabel = (o: TestOrderDTO) => `${o.spec.specName} · v${String(o.spec.version)}`;

export function LabOrdersPage() {
  const t = useTranslations('lab.orders');
  const tShell = useTranslations('shell');
  const tStatus = useTranslations('status.result');
  const tTable = useTranslations('dataTable');
  const tCommon = useTranslations('common');
  const errorText = useErrorText();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const asked = params.get('tab') as Tab | null;
  const tab: Tab = asked && TABS.includes(asked) ? asked : 'all';
  const { membership, ready } = useActiveMembership();
  const roles = membership?.roles ?? [];
  const canDecide = roles.some((r) => DECIDERS.includes(r));
  const summary = useApiQuery('testOrder.summary', { side: 'LAB' }, { enabled: ready });
  const q = useApiInfinite(
    'testOrder.list',
    { side: 'LAB', ...(tab !== 'all' && { tab }), limit: 12 },
    { enabled: ready },
  );
  const rows = q.items as TestOrderDTO[];
  const { ref: listArea, wide } = useMasterDetail(1000);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const preview = rows.find((r) => r.id === previewId) ?? rows[0] ?? null;
  const [rejecting, setRejecting] = useState<TestOrderDTO | null>(null);
  const accept = useLabCommand('testOrder.accept');
  const reject = useLabCommand('testOrder.reject');

  const doAccept = (o: TestOrderDTO) => {
    accept.mutate(
      { testOrderId: o.id },
      {
        onSuccess: () => {
          notify.success(t('accepted', { code: o.code }));
        },
        onError: (e) => {
          const { text, code } = errorText(e);
          notify.error(text, code, tCommon('copyCode'));
        },
      },
    );
  };

  const returned = (o: TestOrderDTO) => o.latestResultSet?.status === 'RETURNED';
  const status = (o: TestOrderDTO) =>
    returned(o) ? (
      <StatusBadge kind="result" value="RETURNED" />
    ) : (
      <StatusBadge kind="order" value={o.status} />
    );

  const actions = (o: TestOrderDTO, size: 'sm' | 'md' = 'sm') =>
    o.status === 'REQUESTED' && canDecide ? (
      <>
        <Button
          size={size}
          variant="secondary"
          onClick={(e) => {
            e.stopPropagation();
            setRejecting(o);
          }}
        >
          {t('reject')}
        </Button>
        <Button
          size={size}
          loading={accept.isPending && accept.variables.testOrderId === o.id}
          onClick={(e) => {
            e.stopPropagation();
            doAccept(o);
          }}
        >
          {t('accept')}
        </Button>
      </>
    ) : o.status === 'REJECTED' || o.status === 'CANCELLED' ? null : (
      <Button size={size} variant={size === 'sm' ? 'ghost' : 'secondary'} asChild>
        <Link
          href={orderHref(o, roles)}
          onClick={(e) => {
            e.stopPropagation();
          }}
        >
          {o.status === 'ACCEPTED' || o.status === 'IN_PROGRESS' || returned(o)
            ? t('continue')
            : t('open')}
        </Link>
      </Button>
    );

  const columns: ColumnDef<TestOrderDTO>[] = [
    {
      id: 'code',
      meta: { width: '160px' },
      header: () => t('columns.order'),
      cell: ({ row }) => <span className="font-mono text-[12px] text-fg">{row.original.code}</span>,
    },
    {
      id: 'lot',
      meta: { width: '190px' },
      header: () => t('columns.lot'),
      cell: ({ row }) => <SpecimenChip code={row.original.lot.code ?? '—'} href={null} />,
    },
    {
      id: 'panel',
      header: () => t('columns.panel'),
      cell: ({ row }) => <span className="block truncate">{panelLabel(row.original)}</span>,
    },
    {
      id: 'from',
      meta: { width: '170px' },
      header: () => t('columns.from'),
      cell: ({ row }) => (
        <span className="block truncate text-fg-muted">{row.original.requestingOrg.name}</span>
      ),
    },
    {
      id: 'status',
      meta: { width: '140px' },
      header: () => t('columns.status'),
      cell: ({ row }) => status(row.original),
    },
    {
      id: 'date',
      meta: { width: '110px', numeric: true },
      header: () => t('columns.date'),
      cell: ({ row }) => (
        <span className="font-mono text-[11px] text-fg-muted">
          {formatDate(row.original.requestedAt)}
        </span>
      ),
    },
    {
      id: 'actions',
      meta: { width: '180px' },
      header: () => <span className="sr-only">{t('columns.actions')}</span>,
      cell: ({ row }) => (
        <span className="flex justify-end gap-[6px] font-sans">{actions(row.original)}</span>
      ),
    },
  ];

  const s = summary.data;
  // Median request → signature: days from 24 h, hours from 1 h, minutes below.
  const turnaround = (h: number | null): { value: string; unit?: string } =>
    h === null
      ? { value: '—' }
      : h >= 24
        ? { value: (h / 24).toFixed(1), unit: t('summary.days') }
        : h >= 1
          ? { value: h.toFixed(1), unit: t('summary.hours') }
          : { value: String(Math.max(1, Math.round(h * 60))), unit: t('summary.minutes') };
  const counts: Record<Tab, number | undefined> = {
    all: s?.tabs.all,
    new: s?.tabs.new,
    in_progress: s?.tabs.in_progress,
    returned: s?.tabs.returned,
    signed: s?.tabs.signed,
  };
  const tabLabel: Record<Tab, string> = {
    all: t('tabs.all'),
    new: t('tabs.new'),
    in_progress: t('tabs.inProgress'),
    returned: t('tabs.returned'),
    signed: t('tabs.signed'),
  };
  const params_ = (o: TestOrderDTO) => {
    const required = o.spec.parameters.filter((p) => p.limitType !== 'REPORT_ONLY').length;
    const reportOnly = o.spec.parameters.length - required;
    return t('rail.parameters', { required: String(required), reportOnly: String(reportOnly) });
  };

  return (
    <>
      <PageHeader
        kicker={tShell('kicker.inTheLab')}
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
              key: 'new',
              label: t('tabs.new'),
              value: (
                <span className={s.tabs.new > 0 ? 'text-warn-fg' : undefined}>{s.tabs.new}</span>
              ),
              onSelect: () => {
                router.replace(`${pathname}?tab=new`, { scroll: false });
              },
            },
            {
              key: 'inProgress',
              label: t('tabs.inProgress'),
              value: String(s.tabs.in_progress),
              animate: 'roll',
              onSelect: () => {
                router.replace(`${pathname}?tab=in_progress`, { scroll: false });
              },
            },
            {
              key: 'returned',
              label: t('tabs.returned'),
              value: (
                <span className={s.tabs.returned > 0 ? 'text-warn-fg' : undefined}>
                  {s.tabs.returned}
                </span>
              ),
              onSelect: () => {
                router.replace(`${pathname}?tab=returned`, { scroll: false });
              },
            },
            {
              key: 'week',
              label: t('summary.signedWeek'),
              value: <span className="text-ok-fg">{s.signedThisWeek}</span>,
            },
            {
              key: 'turnaround',
              label: t('summary.turnaround'),
              ...turnaround(s.medianTurnaroundH),
            },
          ]}
        />
      )}
      <Tabs
        value={tab}
        onValueChange={(v) => {
          setPreviewId(null);
          router.replace(`${pathname}${v === 'all' ? '' : `?tab=${v}`}`, { scroll: false });
        }}
        className="mb-[16px]"
      >
        <TabsList aria-label={t('title')} className="max-w-full overflow-x-auto overflow-y-hidden">
          {TABS.map((k) => (
            <TabsTrigger key={k} value={k}>
              <TabLabel label={tabLabel[k]} count={counts[k]} />
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <QueryBoundary
        query={q}
        skeleton={
          <TableSkeleton
            rows={8}
            widths={['160px', '190px', '30%', '170px', '140px', '110px', '180px']}
          />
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
                getRowId={(x) => x.id}
                selectedId={wide ? (preview?.id ?? null) : null}
                hiddenColumns={wide ? ['from', 'actions'] : []}
                onRowClick={(x) => {
                  if (wide) setPreviewId(x.id);
                  else router.push(orderHref(x, roles));
                }}
                onRowOpen={
                  wide
                    ? (x) => {
                        router.push(orderHref(x, roles));
                      }
                    : undefined
                }
                hasMore={q.hasNextPage}
                onLoadMore={() => void q.fetchNextPage()}
                loadingMore={q.isFetchingNextPage}
              />
              {wide && preview && (
                <div className="w-[340px] shrink-0 self-stretch">
                  <PreviewRail
                    id={preview.id}
                    label={t('rail.label')}
                    code={preview.code}
                    status={status(preview)}
                    context={
                      <>
                        {preview.lot.commonName && <>{preview.lot.commonName} · </>}
                        <i>{preview.lot.botanicalName}</i> · {preview.sample.qtyKg} kg ·{' '}
                        {t('rail.from', { org: preview.requestingOrg.name })}
                      </>
                    }
                    rows={[
                      { label: t('rail.requested'), value: formatStamp(preview.requestedAt) },
                      {
                        label: t('rail.sample'),
                        value: `${preview.sample.code} · ${preview.sample.qtyKg} kg`,
                      },
                      {
                        label: t('rail.spec'),
                        value: `${panelLabel(preview)}${preview.spec.isDemo ? ` (${t('rail.demo')})` : ''}`,
                      },
                      { label: t('rail.parametersLabel'), value: params_(preview) },
                      { label: t('rail.lot'), value: preview.lot.code ?? '—' },
                      ...(preview.latestResultSet
                        ? [
                            {
                              label: t('rail.results'),
                              value: `v${String(preview.latestResultSet.version)} · ${tStatus(
                                preview.latestResultSet.status as 'DRAFT',
                              )}`,
                            },
                          ]
                        : []),
                    ]}
                    note={
                      preview.status === 'REQUESTED'
                        ? t('rail.decideNote')
                        : preview.rejectReason
                          ? t('rail.rejected', { reason: preview.rejectReason })
                          : undefined
                    }
                    actions={actions(preview, 'md')}
                    keysHint={t('rail.keys')}
                  />
                </div>
              )}
            </div>
            <ul className="flex flex-col gap-[8px] md:hidden">
              {rows.map((o) => (
                <li
                  key={o.id}
                  className="flex flex-col gap-[6px] rounded-md border border-border bg-bg-card p-[12px]"
                >
                  <span className="flex items-center justify-between gap-[8px]">
                    <span className="font-mono text-[12px] text-fg">{o.code}</span>
                    {status(o)}
                  </span>
                  <span className="flex items-center justify-between gap-[8px]">
                    <SpecimenChip code={o.lot.code ?? '—'} href={null} />
                    <span className="font-mono text-[11px] text-fg-muted">
                      {formatDate(o.requestedAt)}
                    </span>
                  </span>
                  <span className="truncate text-text-xs text-fg-muted">
                    {panelLabel(o)} · {o.requestingOrg.name}
                  </span>
                  <span className="flex justify-end gap-[6px]">{actions(o)}</span>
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
          </>
        )}
      </QueryBoundary>
      <ReasonDialog
        open={rejecting !== null}
        onOpenChange={(o) => {
          if (!o) setRejecting(null);
        }}
        title={t('rejectDialog.title')}
        description={rejecting ? t('rejectDialog.body', { code: rejecting.code }) : undefined}
        label={t('rejectDialog.reason')}
        hint={t('rejectDialog.hint')}
        confirm={t('rejectDialog.confirm')}
        pending={reject.isPending}
        onConfirm={async (reason) => {
          if (!rejecting) return;
          await reject.mutateAsync({ testOrderId: rejecting.id, reason });
          notify.success(t('rejected', { code: rejecting.code }));
          setRejecting(null);
        }}
      />
    </>
  );
}
