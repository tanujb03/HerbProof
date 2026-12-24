'use client';

// Transfers (screen 13, `/app/transfers`): tabs Incoming (open count) / Outgoing synced to `?dir=`;
// table Transfer · Lot · Direction · Quantity · Status · Date; rows open `/app/transfers/<code>`.
// "Dispatch a lot" opens the dispatch dialog (whole-lot transfers only).
import { Truck } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { DataTable } from '@/components/domain/DataTable';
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
import { formatDate } from '@/lib/format/date';
import { formatKg } from '@/lib/format/qty';
import { Link, usePathname, useRouter } from '@/lib/i18n/navigation';

import { DispatchDialog } from './DispatchDialog';

import type { Role, TransferDTO } from '@herbproof/shared';
import type { ColumnDef } from '@tanstack/react-table';

const CUSTODY: readonly Role[] = ['COLLECTOR', 'PROCESSOR', 'QA_MANAGER'];
export const transferHref = (t: Pick<TransferDTO, 'code'>) =>
  `/app/transfers/${encodeURIComponent(t.code)}`;

export function TransfersListPage() {
  const t = useTranslations('transfers.list');
  const tShell = useTranslations('shell');
  const tTable = useTranslations('dataTable');
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const dir = params.get('dir') === 'outgoing' ? 'outgoing' : 'incoming';
  const { membership, ready } = useActiveMembership();
  const canDispatch = (membership?.roles ?? []).some((r) => CUSTODY.includes(r));
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const summary = useApiQuery('transfer.summary', {}, { enabled: ready });
  const q = useApiInfinite('transfer.list', { dir, limit: 25 }, { enabled: ready });
  const rows = q.items as TransferDTO[];

  const counterparty = (x: TransferDTO) =>
    x.direction === 'OUTGOING'
      ? t('to', { org: x.toOrg.name })
      : t('from', { org: x.fromOrg.name });

  const columns: ColumnDef<TransferDTO>[] = [
    {
      id: 'code',
      meta: { width: '180px' },
      header: () => t('columns.transfer'),
      cell: ({ row }) => <span className="font-mono text-[12px] text-fg">{row.original.code}</span>,
    },
    {
      id: 'lot',
      meta: { width: '200px' },
      header: () => t('columns.lot'),
      cell: ({ row }) => <SpecimenChip code={row.original.lot.code ?? '—'} href={null} />,
    },
    {
      id: 'direction',
      header: () => t('columns.direction'),
      cell: ({ row }) => <span className="block truncate">{counterparty(row.original)}</span>,
    },
    {
      id: 'qty',
      meta: { width: '130px', numeric: true },
      header: () => t('columns.quantity'),
      cell: ({ row }) => formatKg(row.original.dispatchedG),
    },
    {
      id: 'status',
      meta: { width: '200px' },
      header: () => t('columns.status'),
      cell: ({ row }) => <StatusBadge kind="transfer" value={row.original.status} />,
    },
    {
      id: 'date',
      meta: { width: '120px', numeric: true },
      header: () => t('columns.date'),
      cell: ({ row }) => (
        <span className="font-mono text-[11px] text-fg-muted">
          {formatDate(row.original.dispatchedAt)}
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        kicker={tShell('kicker.movement')}
        title={t('title')}
        description={t('description')}
        actions={
          canDispatch && (
            <Button
              icon={<Truck aria-hidden />}
              onClick={() => {
                setDispatchOpen(true);
              }}
            >
              {t('dispatch')}
            </Button>
          )
        }
      />
      <Tabs
        value={dir}
        onValueChange={(v) => {
          router.replace(`${pathname}?dir=${v}`, { scroll: false });
        }}
        className="mb-[16px]"
      >
        <TabsList aria-label={t('title')}>
          <TabsTrigger value="incoming">
            <TabLabel label={t('tabs.incoming')} count={summary.data?.incomingOpen} />
          </TabsTrigger>
          <TabsTrigger value="outgoing">
            <TabLabel label={t('tabs.outgoing')} count={summary.data?.outgoingOpen} />
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <QueryBoundary
        query={q}
        skeleton={
          <TableSkeleton rows={6} widths={['180px', '200px', '30%', '130px', '200px', '120px']} />
        }
      >
        {rows.length === 0 ? (
          <EmptyState sketch="empty-leaf" title={t(`empty.${dir}`)} />
        ) : (
          <>
            <DataTable
              className="max-md:hidden"
              caption={t('title')}
              data={rows}
              columns={columns}
              getRowId={(x) => x.id}
              onRowClick={(x) => {
                router.push(transferHref(x));
              }}
              hasMore={q.hasNextPage}
              onLoadMore={() => void q.fetchNextPage()}
              loadingMore={q.isFetchingNextPage}
            />
            <ul className="flex flex-col gap-[8px] md:hidden">
              {rows.map((x) => (
                <li key={x.id}>
                  <Link
                    href={transferHref(x)}
                    className="flex flex-col gap-[6px] rounded-md border border-border bg-bg-card p-[12px]"
                  >
                    <span className="flex items-center justify-between gap-[8px]">
                      <span className="font-mono text-[12px] text-fg">{x.code}</span>
                      <StatusBadge kind="transfer" value={x.status} />
                    </span>
                    <span className="flex items-center justify-between gap-[8px]">
                      <SpecimenChip code={x.lot.code ?? '—'} href={null} />
                      <span className="font-mono text-[12px] text-fg tnum">
                        {formatKg(x.dispatchedG)}
                      </span>
                    </span>
                    <span className="flex items-center justify-between gap-[8px] text-text-xs text-fg-muted">
                      <span className="truncate">{counterparty(x)}</span>
                      <span className="font-mono">{formatDate(x.dispatchedAt)}</span>
                    </span>
                  </Link>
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

      {canDispatch && (
        <DispatchDialog
          open={dispatchOpen}
          onOpenChange={setDispatchOpen}
          onDispatched={() => {
            router.replace(`${pathname}?dir=outgoing`, { scroll: false });
          }}
        />
      )}
    </>
  );
}
