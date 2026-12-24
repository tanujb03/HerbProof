'use client';

// Trace / recall (screen 21, `/app/trace/[code]`, loud moment 5). The LineageGraph sits in an Igloo
// HUD frame (four 16 px brackets in --hud, label "Upstream ← focus → downstream · depth n") over a
// dot grid and seeded contour lines (d3-contour over simplex noise, cached per code). The trace is
// asked with scope IMPACT, so the focus's sister lots are on the graph and the recall path —
// focus → ancestors → sister lots — draws in saffron dashes, 120 ms apart; impacted lots flash a
// ring when it completes (MI-23; static dashed under reduced motion). Below: the impact table (Lot,
// Holder, On hand, Alert, Contribution), Export impact CSV, and the "What happens on raise" side
// card with its Kalam aside. Raise lists the organisations to be notified (R15: flags, not edits).
// Recall (RESERVED, human-only) shows only when the viewer's org holds the focus lot; on success
// MI-33 stamps RECALLED in the header. `?recall=1` (from lot detail) = the recall kicker.
import { Download, Siren, Undo2 } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';

import { ContourField } from '@/components/domain/ContourField';
import { DataTable } from '@/components/domain/DataTable';
import { HudFrame } from '@/components/domain/HudFrame';
import { LineageGraph } from '@/components/domain/LineageGraph';
import { type Direction } from '@/components/domain/lineageLayout';
import { SpecimenChip } from '@/components/domain/SpecimenChip';
import { SpecimenThumb } from '@/components/domain/SpecimenThumb';
import { StatusBadge } from '@/components/domain/StatusBadge';
import { Dwell } from '@/components/motion/Dwell';
import { NumberRoll } from '@/components/motion/NumberRoll';
import { VerdictStamp } from '@/components/motion/VerdictStamp';
import { PageHeader } from '@/components/shell/PageHeader';
import { useActiveMembership } from '@/components/shell/useActiveMembership';
import { QueryBoundary } from '@/components/states/QueryBoundary';
import { CardSkeleton } from '@/components/states/Skeletons';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { formatKg } from '@/lib/format/qty';
import { notify } from '@/lib/toast';
import { useMinWidth } from '@/lib/useMinWidth';

import { ReasonDialog } from '../lab/ReasonDialog';

import { useLineageCommand, useRecallImpact, useTrace } from './hooks';
import { impactCsv, recallPath } from './recallPath';

import type { LineageTraceDTO, RecallImpactDTO } from '@herbproof/shared';
import type { ColumnDef } from '@tanstack/react-table';

const DEPTH = 3;
type ImpactRow = RecallImpactDTO['rows'][number];

export function TracePage({ code }: { code: string }) {
  const trace = useTrace({ code, direction: 'BOTH', depth: DEPTH, scope: 'IMPACT' });
  const impact = useRecallImpact({ code });
  return (
    <QueryBoundary query={trace} skeleton={<CardSkeleton lines={10} />}>
      {trace.data && <Trace code={code} trace={trace.data} impact={impact.data ?? null} />}
    </QueryBoundary>
  );
}

function Trace({
  code,
  trace,
  impact,
}: {
  code: string;
  trace: LineageTraceDTO;
  impact: RecallImpactDTO | null;
}) {
  const t = useTranslations('trace');
  const tShell = useTranslations('shell');
  const tStatus = useTranslations('status');
  const tTable = useTranslations('dataTable');
  const params = useSearchParams();
  const recallMode = params.get('recall') === '1';
  const wide = useMinWidth(768);
  const { membership, ready } = useActiveMembership();
  const isQa = (membership?.roles ?? []).includes('QA_MANAGER');
  const [direction, setDirection] = useState<Direction>('BOTH');
  const [raising, setRaising] = useState(false);
  const [recalling, setRecalling] = useState(false);
  const [recalled, setRecalled] = useState(false);
  const raise = useLineageCommand('investigation.raise');
  const recall = useLineageCommand('lot.recall');

  const focus = trace.nodes.find((n) => n.lotId === trace.focusLotId);
  const rows = useMemo(() => impact?.rows ?? [], [impact]);
  const impacted = useMemo(
    () => new Set(rows.map((r) => r.lotId).filter((id) => id !== trace.focusLotId)),
    [rows, trace.focusLotId],
  );
  const path = useMemo(
    () => recallPath(trace.focusLotId, trace.edges, impacted),
    [trace.focusLotId, trace.edges, impacted],
  );
  // Organisations a raise would notify: holders of related lots other than us, not recalled.
  const notified = useMemo(
    () =>
      [
        ...new Set(rows.filter((r) => !r.own && r.alert !== 'RECALLED').map((r) => r.holderName)),
      ].sort(),
    [rows],
  );
  const flaggable = rows.filter((r) => !r.own && r.alert !== 'RECALLED').length;
  const onHandG = rows
    .filter((r) => r.own && r.qtyKg !== null)
    .reduce((a, r) => a + BigInt((r.qtyKg ?? '0').replace('.', '')), 0n);
  const canRecall =
    ready && isQa && focus?.own === true && focus.alert !== 'RECALLED' && focus.status !== 'DRAFT';
  const isRecalled = recalled || focus?.alert === 'RECALLED';

  const columns: ColumnDef<ImpactRow>[] = [
    {
      id: 'lot',
      meta: { width: '190px' },
      header: () => t('impact.columns.lot'),
      cell: ({ row }) => (
        <SpecimenChip
          code={row.original.code ?? '—'}
          alert={row.original.alert === 'NONE' ? null : row.original.alert}
          href={
            row.original.own && row.original.code
              ? `/app/lots/${encodeURIComponent(row.original.code)}`
              : null
          }
        />
      ),
    },
    {
      id: 'holder',
      header: () => t('impact.columns.holder'),
      cell: ({ row }) => <span className="block truncate">{row.original.holderName}</span>,
    },
    {
      id: 'onHand',
      meta: { width: '130px', numeric: true },
      header: () => t('impact.columns.onHand'),
      cell: ({ row }) =>
        row.original.qtyKg !== null ? (
          <span className="tnum font-mono text-[12px] text-fg">{row.original.qtyKg} kg</span>
        ) : (
          <span className="text-text-xs text-fg-faint" title={t('impact.notShown')}>
            —
          </span>
        ),
    },
    {
      id: 'alert',
      meta: { width: '190px' },
      header: () => t('impact.columns.alert'),
      cell: ({ row }) =>
        row.original.alert === 'NONE' ? (
          <span className="text-fg-faint">—</span>
        ) : (
          <StatusBadge kind="alert" value={row.original.alert} />
        ),
    },
    {
      id: 'contribution',
      meta: { width: '130px', numeric: true },
      header: () => t('impact.columns.contribution'),
      cell: ({ row }) => (
        <span className="tnum font-mono text-[12px] text-fg">
          {row.original.contributionShare} %
        </span>
      ),
    },
  ];

  const exportCsv = () => {
    const csv = impactCsv(
      [
        t('impact.columns.lot'),
        t('impact.columns.holder'),
        t('impact.columns.onHand'),
        t('impact.columns.alert'),
        t('impact.columns.contribution'),
      ],
      rows.map((r) => [
        r.code,
        r.holderName,
        r.qtyKg,
        r.alert === 'NONE' ? '' : r.alert,
        `${r.contributionShare} %`,
      ]),
    );
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `impact-${code}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHeader
        kicker={recallMode ? tShell('kicker.qualityRecall') : tShell('kicker.quality')}
        thumbnail={
          <SpecimenThumb flagged={focus?.alert === 'UNDER_INVESTIGATION'} recalled={isRecalled} />
        }
        title={t('titleCode', { code })}
        description={t('description')}
        stamp={
          isRecalled ? (
            <VerdictStamp verdict="RECALLED" label={tStatus('alert.RECALLED')} play={recalled} />
          ) : undefined
        }
        readouts={
          impact
            ? [
                { key: 'lots', label: t('readouts.lots'), value: String(impact.counts.lots) },
                { key: 'orgs', label: t('readouts.orgs'), value: String(impact.counts.orgs) },
                {
                  key: 'onHand',
                  label: t('readouts.onHand'),
                  // MI-02: the impacted quantity rolls in.
                  value: (
                    <>
                      <NumberRoll value={formatKg(onHandG).replace(' kg', '')} />
                      <span className="ml-[4px] text-[12px] text-fg-muted">kg</span>
                    </>
                  ),
                },
              ]
            : undefined
        }
        actions={
          canRecall && !recalled ? (
            <Button
              variant="danger"
              icon={<Undo2 aria-hidden />}
              onClick={() => {
                setRecalling(true);
              }}
            >
              {t('recall.action')}
            </Button>
          ) : undefined
        }
      />

      <HudFrame label={t('hud', { n: String(DEPTH) })} className="mb-[16px]">
        <div className="relative">
          <LineageGraph
            trace={trace}
            direction={direction}
            onDirectionChange={setDirection}
            recallPath={path}
            impacted={impacted}
            background={<ContourField seed={code} />}
            vertical={!wide}
            maxHeight={wide ? 520 : 480}
          />
          {membership?.isSandbox && (
            <Dwell>
              <span className="pointer-events-none absolute bottom-[16px] left-[20px] z-[6] flex items-end gap-[6px] font-hand text-text-md text-hand-ink">
                <svg aria-hidden viewBox="0 0 40 28" className="h-[28px] w-[40px]">
                  <path
                    d="M20 2 V12 M20 12 C 14 16, 10 18, 4 26 M20 12 C 24 18, 28 20, 36 25 M20 14 C 19 19, 21 22, 19 27"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                </svg>
                {t('dwell')}
              </span>
            </Dwell>
          )}
        </div>
      </HudFrame>

      <div className="grid items-start gap-[16px] xl:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-label={t('impact.card')} className="min-w-0">
          <div className="mb-[10px] flex flex-wrap items-center justify-between gap-[12px]">
            <h2 className="text-text-lg font-semibold text-fg">
              {impact
                ? t('impact.title', {
                    lots: impact.counts.lots,
                    n: String(impact.counts.lots),
                    orgs: impact.counts.orgs,
                    m: String(impact.counts.orgs),
                  })
                : t('impact.card')}
            </h2>
            <Button
              variant="secondary"
              size="sm"
              icon={<Download aria-hidden />}
              disabled={rows.length === 0}
              onClick={exportCsv}
            >
              {t('impact.export')}
            </Button>
          </div>
          <DataTable
            caption={t('impact.card')}
            data={rows}
            columns={columns}
            getRowId={(r) => r.lotId}
            selectedId={trace.focusLotId}
            loading={impact === null}
            hiddenColumns={wide ? [] : ['holder', 'contribution']}
          />
          <p className="sr-only">{tTable('showing', { count: rows.length, total: rows.length })}</p>
        </section>

        <Card aria-label={t('raise.what')} className="relative">
          <CardHeader title={t('raise.what')} />
          <p className="text-text-sm text-fg">{t('raise.whatBody')}</p>
          <p className="mt-[8px] text-text-xs text-fg-muted">{t('raise.r15')}</p>
          <p aria-hidden className="mt-[10px] -rotate-2 font-hand text-text-md text-hand-ink">
            {t('raise.aside')}
          </p>
          {isQa && (
            <Button
              className="mt-[14px] w-full"
              variant="danger"
              icon={<Siren aria-hidden />}
              disabled={flaggable === 0}
              onClick={() => {
                setRaising(true);
              }}
            >
              {t('raise.action', { count: flaggable, n: String(flaggable) })}
            </Button>
          )}
          {isQa && flaggable === 0 && impact && (
            <p className="mt-[8px] text-text-xs text-fg-muted">{t('raise.none')}</p>
          )}
        </Card>
      </div>

      <ReasonDialog
        open={raising}
        onOpenChange={setRaising}
        title={t('raise.confirmTitle')}
        description={`${t('raise.confirmBody')} ${notified.join(', ')}. ${t('raise.r15')}`}
        label={t('raise.reasonLabel')}
        confirm={t('raise.confirm')}
        pending={raise.isPending}
        onConfirm={async (reason) => {
          const res = await raise.mutateAsync({ rootLotId: trace.focusLotId, reason });
          setRaising(false);
          notify.success(t('raise.raised', { n: String(res.data.orgsNotified) }));
        }}
      />
      <ReasonDialog
        open={recalling}
        onOpenChange={setRecalling}
        title={t('recall.title', { code })}
        description={t('recall.body', { code })}
        label={t('recall.reason')}
        confirm={t('recall.action')}
        pending={recall.isPending}
        onConfirm={async (reason) => {
          await recall.mutateAsync({ lotId: trace.focusLotId, reason });
          setRecalling(false);
          setRecalled(true);
          notify.success(t('recall.done', { code }));
        }}
      />
    </>
  );
}
