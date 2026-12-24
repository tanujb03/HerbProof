'use client';

// Samples (screen 15, `/app/samples`): summary strip (Not sent · At the lab · Signed · Returned ·
// Sampled this month), table Sample · From lot · Mass · Test order · lab · Status · action, and the
// v1.3 preview rail at ≥ 1280 px (first row selected, ↑/↓ moves, Enter opens the lot). "Take a
// sample" opens the dialog; `?request=CODE` (lots bulk bar) opens it with that lot chosen.
// Sample mass leaves the lot's balance (the SAMPLE operation; R2 counts samples).
import { Plus } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { DataTable } from '@/components/domain/DataTable';
import { PreviewRail } from '@/components/domain/PreviewRail';
import { kgText } from '@/components/domain/qty';
import { ReadoutStrip } from '@/components/domain/ReadoutStrip';
import { SpecimenChip } from '@/components/domain/SpecimenChip';
import { StatusBadge } from '@/components/domain/StatusBadge';
import { FadeUp } from '@/components/motion/FadeUp';
import { Scramble } from '@/components/motion/Scramble';
import { PageHeader } from '@/components/shell/PageHeader';
import { useActiveMembership } from '@/components/shell/useActiveMembership';
import { EmptyState } from '@/components/states/EmptyState';
import { QueryBoundary } from '@/components/states/QueryBoundary';
import { TableSkeleton } from '@/components/states/Skeletons';
import { Button } from '@/components/ui/button';
import { useApiInfinite, useApiQuery } from '@/lib/api/hooks';
import { useErrorText } from '@/lib/api/useErrorText';
import { formatStamp } from '@/lib/format/date';
import { formatKg } from '@/lib/format/qty';
import { Link, useRouter } from '@/lib/i18n/navigation';
import { notify } from '@/lib/toast';
import { useMasterDetail } from '@/lib/useMasterDetail';

import { useLabCommand } from './hooks';
import { RequestTestDialog, TakeSampleDialog, type SampleTarget } from './SampleDialogs';

import type { Role, SampleDTO } from '@herbproof/shared';
import type { ColumnDef } from '@tanstack/react-table';

const SAMPLERS: readonly Role[] = ['PROCESSOR', 'QA_MANAGER'];
const PAGE = 12;
const lotHref = (s: SampleDTO) =>
  s.lot.code ? `/app/lots/${encodeURIComponent(s.lot.code)}` : null;
const orderHref = (s: SampleDTO) => (s.lot.code ? `${lotHref(s) ?? ''}?tab=lab` : null);

export function SamplesPage() {
  const t = useTranslations('lab.samples');
  const tShell = useTranslations('shell');
  const tPart = useTranslations('lots.part');
  const tForm = useTranslations('lots.form');
  const tTable = useTranslations('dataTable');
  const tCommon = useTranslations('common');
  const params = useSearchParams();
  const router = useRouter();
  const errorText = useErrorText();
  const { membership, ready } = useActiveMembership();
  const canSample = (membership?.roles ?? []).some((r) => SAMPLERS.includes(r));
  const preset = params.get('request')?.split(',')[0] ?? null;
  const [takeOpen, setTakeOpen] = useState(preset !== null);
  const [requestFor, setRequestFor] = useState<SampleTarget | null>(null);
  const summary = useApiQuery('sample.summary', {}, { enabled: ready });
  const q = useApiInfinite('sample.list', { limit: PAGE }, { enabled: ready });
  const rows = q.items as SampleDTO[];
  const { ref: listArea, wide } = useMasterDetail(1000);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const preview = rows.find((r) => r.id === previewId) ?? rows[0] ?? null;
  const send = useLabCommand('sample.send');

  const doSend = (s: SampleDTO) => {
    if (!s.testOrder) return;
    send.mutate(
      { sampleId: s.id, testOrderId: s.testOrder.id },
      {
        onSuccess: () => {
          notify.success(t('sent', { code: s.code }));
        },
        onError: (e) => {
          notify.error(errorText(e).text, errorText(e).code, tCommon('copyCode'));
        },
      },
    );
  };

  const action = (s: SampleDTO) => {
    if (s.stage === 'NOT_SENT' && s.testOrder && canSample)
      return (
        <Button
          size="sm"
          variant="secondary"
          loading={send.isPending && send.variables.sampleId === s.id}
          onClick={(e) => {
            e.stopPropagation();
            doSend(s);
          }}
        >
          {t('send')}
        </Button>
      );
    if (!s.testOrder && s.stage === 'NOT_SENT' && canSample)
      return (
        <Button
          size="sm"
          variant="secondary"
          onClick={(e) => {
            e.stopPropagation();
            setRequestFor({
              sampleId: s.id,
              sampleCode: s.code,
              materialId: null,
              botanicalName: s.lot.botanicalName,
              form: s.lot.form,
            });
          }}
        >
          {t('requestTest')}
        </Button>
      );
    const href = orderHref(s);
    return s.testOrder && href ? (
      <Button size="sm" variant="ghost" asChild>
        <Link
          href={href}
          onClick={(e) => {
            e.stopPropagation();
          }}
        >
          {t('viewOrder')}
        </Link>
      </Button>
    ) : null;
  };

  const columns: ColumnDef<SampleDTO>[] = [
    {
      id: 'code',
      meta: { width: '170px' },
      header: () => t('columns.sample'),
      cell: ({ row }) => (
        <span className="font-mono text-[12px] text-fg">
          <Scramble text={row.original.code} />
        </span>
      ),
    },
    {
      id: 'lot',
      meta: { width: '190px' },
      header: () => t('columns.lot'),
      cell: ({ row }) => <SpecimenChip code={row.original.lot.code ?? '—'} href={null} />,
    },
    {
      id: 'mass',
      meta: { width: '110px', numeric: true },
      header: () => t('columns.mass'),
      cell: ({ row }) => formatKg(row.original.qtyG),
    },
    {
      id: 'order',
      header: () => t('columns.order'),
      cell: ({ row }) => (
        <span className="block truncate font-mono text-[11px] text-fg-muted">
          {row.original.testOrder
            ? `${row.original.testOrder.code} · ${row.original.testOrder.labName}`
            : '—'}
        </span>
      ),
    },
    {
      id: 'status',
      meta: { width: '130px' },
      header: () => t('columns.status'),
      cell: ({ row }) => <StatusBadge kind="sample" value={row.original.stage} />,
    },
    {
      id: 'action',
      meta: { width: '140px' },
      header: () => <span className="sr-only">{t('columns.action')}</span>,
      cell: ({ row }) => <span className="flex justify-end font-sans">{action(row.original)}</span>,
    },
  ];

  const s = summary.data;
  return (
    <>
      <PageHeader
        kicker={tShell('kicker.inTheLab')}
        title={t('title')}
        description={t('description')}
        actions={
          canSample && (
            <Button
              icon={<Plus aria-hidden />}
              onClick={() => {
                setTakeOpen(true);
              }}
            >
              {t('take')}
            </Button>
          )
        }
      />
      {s && (
        <ReadoutStrip
          className="mb-[16px]"
          size="md"
          label={t('summary.label')}
          items={[
            {
              key: 'notSent',
              label: t('summary.notSent'),
              value: String(s.notSent),
              animate: 'roll',
            },
            {
              key: 'atLab',
              label: t('summary.atLab'),
              value: <span className={s.atLab > 0 ? 'text-warn-fg' : undefined}>{s.atLab}</span>,
            },
            {
              key: 'signed',
              label: t('summary.signed'),
              value: <span className={s.signed > 0 ? 'text-ok-fg' : undefined}>{s.signed}</span>,
            },
            {
              key: 'returned',
              label: t('summary.returned'),
              value: (
                <span className={s.returned > 0 ? 'text-warn-fg' : undefined}>{s.returned}</span>
              ),
            },
            {
              key: 'month',
              label: t('summary.month'),
              value: kgText(BigInt(s.monthG)),
              unit: 'kg',
              animate: 'roll',
            },
          ]}
        />
      )}
      <QueryBoundary
        query={q}
        skeleton={
          <TableSkeleton rows={8} widths={['170px', '190px', '110px', '30%', '130px', '140px']} />
        }
      >
        {rows.length === 0 ? (
          <EmptyState
            sketch="empty-root"
            title={t('empty')}
            action={
              canSample ? (
                <Button
                  onClick={() => {
                    setTakeOpen(true);
                  }}
                >
                  {t('take')}
                </Button>
              ) : undefined
            }
          />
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
                hiddenColumns={wide ? ['order'] : []}
                onRowClick={(x) => {
                  if (wide) setPreviewId(x.id);
                  else {
                    const href = lotHref(x);
                    if (href) router.push(href);
                  }
                }}
                onRowOpen={
                  wide
                    ? (x) => {
                        const href = lotHref(x);
                        if (href) router.push(href);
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
                    status={<StatusBadge kind="sample" value={preview.stage} />}
                    context={
                      <>
                        {t('rail.from', { code: preview.lot.code ?? '—' })} ·{' '}
                        {preview.lot.commonName && <>{preview.lot.commonName} · </>}
                        <i>{preview.lot.botanicalName}</i> · {tPart(preview.lot.plantPart)}{' '}
                        {tForm(preview.lot.form).toLowerCase()}
                      </>
                    }
                    rows={[
                      { label: t('rail.mass'), value: formatKg(preview.qtyG) },
                      { label: t('rail.taken'), value: formatStamp(preview.takenAt) },
                      { label: t('rail.seal'), value: preview.sealId ?? '—' },
                      { label: t('rail.lab'), value: preview.testOrder?.labName ?? '—' },
                      { label: t('rail.order'), value: preview.testOrder?.code ?? '—' },
                      { label: t('rail.operation'), value: preview.operationCode ?? '—' },
                    ]}
                    note={preview.stage === 'NOT_SENT' ? t('rail.notSentNote') : undefined}
                    actions={
                      <>
                        {preview.testOrder && orderHref(preview) && (
                          <Button asChild size="sm">
                            <Link href={orderHref(preview) ?? ''}>{t('rail.openOrder')}</Link>
                          </Button>
                        )}
                        {lotHref(preview) && (
                          <Button asChild size="sm" variant="secondary">
                            <Link href={lotHref(preview) ?? ''}>{t('rail.openLot')}</Link>
                          </Button>
                        )}
                      </>
                    }
                    keysHint={t('rail.keys')}
                  />
                </div>
              )}
            </div>
            <ul className="flex flex-col gap-[8px] md:hidden">
              {rows.map((x, i) => (
                <li key={x.id}>
                  <FadeUp
                    index={i}
                    className="flex flex-col gap-[6px] rounded-md border border-border bg-bg-card p-[12px]"
                  >
                    <span className="flex items-center justify-between gap-[8px]">
                      <span className="font-mono text-[12px] text-fg">{x.code}</span>
                      <StatusBadge kind="sample" value={x.stage} />
                    </span>
                    <span className="flex items-center justify-between gap-[8px]">
                      <SpecimenChip code={x.lot.code ?? '—'} />
                      <span className="font-mono text-[12px] text-fg tnum">{formatKg(x.qtyG)}</span>
                    </span>
                    {x.testOrder && (
                      <span className="truncate font-mono text-[11px] text-fg-muted">
                        {x.testOrder.code} · {x.testOrder.labName}
                      </span>
                    )}
                    <span className="flex justify-end">{action(x)}</span>
                  </FadeUp>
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
      {canSample && (
        <TakeSampleDialog open={takeOpen} onOpenChange={setTakeOpen} presetLotKey={preset} />
      )}
      <RequestTestDialog
        target={requestFor}
        onOpenChange={(o) => {
          if (!o) setRequestFor(null);
        }}
      />
    </>
  );
}
