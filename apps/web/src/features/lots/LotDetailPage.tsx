'use client';

// Lot detail (screen 09, `/app/lots/[code]`): header (material kicker · resin swatch with flag dot ·
// mono 28 code scrambling in (MI-01) · disposition-aware StatusBadge · holder + provenance line ·
// Trace / Request test / Publish passport / ⋯), investigation or recall banner, 5-readout strip,
// the lot's own MassBalanceBar, and 7 URL-synced tabs (?tab=). Another org's view (an open
// investigation, a transfer) is read-only: no actions, a neutral ribbon. DRAFT → the edit form.
import { useQueryClient } from '@tanstack/react-query';
import {
  Download,
  ExternalLink,
  FileText,
  ImageIcon,
  Link2,
  MoreHorizontal,
  Network,
  RefreshCw,
  TestTube2,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { AlertBanner } from '@/components/domain/AlertBanner';
import { DataTable } from '@/components/domain/DataTable';
import { EvidenceBadge } from '@/components/domain/EvidenceBadge';
import { FormField } from '@/components/domain/FormField';
import { LineageGraph } from '@/components/domain/LineageGraph';
import { MassBalanceBar } from '@/components/domain/MassBalanceBar';
import { ReadoutStrip } from '@/components/domain/ReadoutStrip';
import { SpecimenThumb } from '@/components/domain/SpecimenThumb';
import { StatusBadge } from '@/components/domain/StatusBadge';
import { TickRule } from '@/components/domain/TickRule';
import { Timeline } from '@/components/domain/Timeline';
import { FadeUp } from '@/components/motion/FadeUp';
import { Scramble } from '@/components/motion/Scramble';
import { useBreadcrumbs } from '@/components/shell/breadcrumbs';
import { useActiveMembership } from '@/components/shell/useActiveMembership';
import { EmptyState } from '@/components/states/EmptyState';
import { QueryBoundary } from '@/components/states/QueryBoundary';
import { CardSkeleton, SkeletonBlock, TimelineSkeleton } from '@/components/states/Skeletons';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useSites } from '@/features/catalog/hooks';
import { uploadEvidence, ACCEPT } from '@/features/evidence/upload';
import { ApiError, apiCommand } from '@/lib/api/client';
import { useApiQuery, useIdempotencyKey } from '@/lib/api/hooks';
import { getOrgId } from '@/lib/api/orgStore';
import { commandBus } from '@/lib/commandBus';
import { formatDate, formatStamp } from '@/lib/format/date';
import { formatKg } from '@/lib/format/qty';
import { Link, usePathname, useRouter } from '@/lib/i18n/navigation';
import { notify } from '@/lib/toast';
import { useMinWidth } from '@/lib/useMinWidth';
import { cn } from '@/lib/utils';
import { todayInIndia, type LotRecords, type Role } from '@herbproof/shared';

import { dispositionSummary, ledgerLines, toTimeline } from './detail';

import type { Queries } from '@/lib/api/registry';
import type { ColumnDef } from '@tanstack/react-table';

type Lot = Queries['lot.get']['output'];
const TABS = ['overview', 'lineage', 'custody', 'lab', 'qa', 'evidence', 'history'] as const;
type Tab = (typeof TABS)[number];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function LotDetailPage({ code }: { code: string }) {
  const ref = decodeURIComponent(code);
  const router = useRouter();
  const q = useApiQuery('lot.get', UUID.test(ref) ? { lotId: ref } : { code: ref });
  const lot = q.data;
  useEffect(() => {
    if (lot?.status === 'DRAFT') router.replace(`/app/lots/${lot.id}/edit`);
  }, [lot, router]);
  const tList = useTranslations('lots.list');
  useBreadcrumbs(
    lot ? [{ label: tList('title'), href: '/app/lots' }, { label: lot.code ?? '—' }] : [],
  );

  return (
    <QueryBoundary query={q} skeleton={<DetailSkeleton />}>
      {lot && lot.status !== 'DRAFT' ? <Detail lot={lot} /> : <DetailSkeleton />}
    </QueryBoundary>
  );
}

function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-[16px]" aria-busy>
      <SkeletonBlock className="h-[12px] w-[260px]" />
      <SkeletonBlock className="h-[32px] w-[360px]" />
      <SkeletonBlock className="h-[80px] w-full" />
      <SkeletonBlock className="h-[36px] w-[520px]" />
      <CardSkeleton lines={5} />
    </div>
  );
}

function Detail({ lot }: { lot: Lot }) {
  const t = useTranslations('lots.detail');
  const tLots = useTranslations('lots');
  const tPart = useTranslations('lots.part');
  const tForm = useTranslations('lots.form');
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { membership } = useActiveMembership();
  const roles: readonly Role[] = membership?.roles ?? [];
  const own = lot.view === 'OWN';
  const isHolder = lot.holderOrg.id === membership?.orgId;
  const records = useApiQuery('lot.records', { lotId: lot.id });
  const trace = useApiQuery(
    'lineage.trace',
    // Overview mini graph: show fewer nodes rather than zooming text below 11 px (screen 09).
    { code: lot.code ?? '', direction: 'BOTH', depth: 1 },
    { enabled: lot.code !== null },
  );
  const rec = records.data;
  const [publishOpen, setPublishOpen] = useState(false);
  const [amendOpen, setAmendOpen] = useState(false);

  const tabParam = params.get('tab');
  const tab: Tab = (TABS as readonly string[]).includes(tabParam ?? '')
    ? (tabParam as Tab)
    : 'overview';
  const setTab = (next: string) => {
    const p = new URLSearchParams(params.toString());
    if (next === 'overview') p.delete('tab');
    else p.set('tab', next);
    const qs = p.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ''}`, { scroll: false });
  };

  const material = lot.material.commonNames[0] ?? lot.material.botanicalName;
  const kicker = [
    material,
    lot.material.botanicalName,
    tPart(lot.material.plantPart),
    tForm(lot.form),
  ]
    .join(' · ')
    .toUpperCase();
  const parents = (trace.data?.edges ?? []).filter((e) => e.childLotId === lot.id).length;
  const place = lot.site?.district ?? lot.site?.state ?? null;
  const origin =
    lot.originType === 'SOURCE'
      ? tLots('origin.SOURCE', { site: place ?? '—' })
      : tLots('origin.DERIVED', { count: parents, n: String(parents) });
  const provenance = [
    // Mid-sentence "you" stays lowercase (own message, not the column label "You").
    isHolder ? t('heldByYou') : t('held', { holder: lot.holderOrg.name }),
    lot.originType === 'SOURCE'
      ? [
          t('declaredBy', {
            org: lot.originOrg.name,
            date: lot.submittedAt ? formatDate(lot.submittedAt) : '—',
          }),
          place ? t('at', { place }) : '',
        ]
          .filter(Boolean)
          .join(' ')
      : t('derived', { count: parents, n: String(parents) }),
  ].join(' · ');

  const disposition = rec ? dispositionSummary(rec.qaReviews) : [];
  const dispositionText = disposition
    .map((p, i) => {
      const key =
        p.kind === 'ACCEPT' ? 'accepted' : p.kind === 'QUARANTINE' ? 'quarantined' : 'rejected';
      const s = t(`disposition.${key}`, { qty: formatKg(p.g) });
      return i === 0
        ? s.charAt(0).toUpperCase() + s.slice(1)
        : s.charAt(0).toLowerCase() + s.slice(1);
    })
    .join(' · ');

  const ledger = rec?.ledger ?? null;
  // Counts match what each tab lists (the viewer's org's part), not lot.get's all-org totals.
  const evidenceCount = useApiQuery('evidence.list', { linkedType: 'LOT', linkedId: lot.id });
  const counts = {
    custody: rec?.transfers.length ?? 0,
    lab: rec?.testOrders.length ?? 0,
    qa: rec?.qaReviews.length ?? 0,
    evidence: evidenceCount.data?.items.filter((e) => !e.superseded).length ?? 0,
  };
  const withCount = (label: string, n: number) => t('tabs.withCount', { label, n: String(n) });

  const canRequestTest = isHolder && (roles.includes('PROCESSOR') || roles.includes('QA_MANAGER'));
  const canPublish = isHolder && roles.includes('QA_MANAGER') && lot.code !== null;
  const canRecall = isHolder && roles.includes('QA_MANAGER') && lot.alert !== 'RECALLED';
  const canAmend =
    own &&
    (roles.includes('COLLECTOR') || roles.includes('PROCESSOR') || roles.includes('QA_MANAGER'));

  return (
    <div className="flex flex-col gap-[16px]">
      {!own && !isHolder && (
        <div
          role="note"
          className="rounded-md border border-border bg-bg-subtle px-[16px] py-[10px] text-text-sm text-fg-muted"
        >
          {t('partnerView')}
        </div>
      )}

      {/* Header */}
      <div>
        <header className="flex flex-col gap-[12px] lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-[16px]">
            <SpecimenThumb
              flagged={lot.alert === 'UNDER_INVESTIGATION'}
              recalled={lot.alert === 'RECALLED'}
            />
            <div className="min-w-0">
              <p className="mb-[8px] truncate font-mono text-[11px] tracking-[0.08em] text-fg-muted">
                {kicker}
              </p>
              <div className="flex flex-wrap items-center gap-[12px]">
                <h1 className="font-mono text-[28px] font-medium leading-[32px] text-fg tnum">
                  <Scramble text={lot.code ?? lot.id.slice(0, 8)} />
                </h1>
                {dispositionText ? (
                  <span className="inline-flex items-center gap-[8px]">
                    <StatusBadge kind="review" value="DECIDED" />
                    <span className="text-text-sm text-fg">{dispositionText}</span>
                  </span>
                ) : (
                  <StatusBadge kind="lot" value={lot.status} />
                )}
                {lot.alert !== 'NONE' && <StatusBadge kind="alert" value={lot.alert} />}
              </div>
              <p className="mt-[8px] text-text-sm text-fg-muted">{provenance}</p>
            </div>
          </div>
          {(own || isHolder) && (
            <div className="flex shrink-0 flex-wrap items-center gap-[8px]">
              {lot.code && (
                <Button asChild variant="secondary">
                  <Link href={`/app/trace/${encodeURIComponent(lot.code)}`}>
                    <Network aria-hidden />
                    {t('actions.trace')}
                  </Link>
                </Button>
              )}
              {canRequestTest && lot.code && (
                <Button asChild variant="secondary">
                  <Link href={`/app/samples?request=${encodeURIComponent(lot.code)}`}>
                    <TestTube2 aria-hidden />
                    {t('actions.requestTest')}
                  </Link>
                </Button>
              )}
              {canPublish && (
                <Button
                  onClick={() => {
                    setPublishOpen(true);
                  }}
                >
                  {t('actions.publishPassport')}
                </Button>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label={t('actions.more')}>
                    <MoreHorizontal aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {canRecall && lot.code && (
                    <DropdownMenuItem asChild>
                      <Link
                        href={`/app/trace/${encodeURIComponent(lot.code)}?recall=1`}
                        title={t('recallHint')}
                      >
                        {t('actions.recall')}
                      </Link>
                    </DropdownMenuItem>
                  )}
                  {canAmend && (
                    <DropdownMenuItem
                      onSelect={() => {
                        setAmendOpen(true);
                      }}
                    >
                      {t('actions.amend')}
                    </DropdownMenuItem>
                  )}
                  {(canRecall || canAmend) && <DropdownMenuSeparator />}
                  <DropdownMenuItem
                    onSelect={() => {
                      void navigator.clipboard
                        .writeText(window.location.href)
                        .then(() => notify.success(t('actions.linkCopied')));
                    }}
                  >
                    <Link2 aria-hidden className="size-[14px]" />
                    {t('actions.copyLink')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </header>
        <TickRule className="mt-[14px]" />
      </div>

      {/* Alert banner */}
      {lot.alert === 'RECALLED' ? (
        <AlertBanner variant="recalled">
          {t('banner.recalled', { date: formatDate(lot.updatedAt), org: lot.holderOrg.name })}
        </AlertBanner>
      ) : rec?.investigation ? (
        <AlertBanner
          variant="investigation"
          action={
            rec.investigation.rootLotCode ? (
              <Link href={`/app/trace/${encodeURIComponent(rec.investigation.rootLotCode)}`}>
                {t('banner.openTrace')}
              </Link>
            ) : undefined
          }
        >
          {t('banner.investigation', {
            org: rec.investigation.raisedByYou ? t('banner.you') : rec.investigation.raisedByOrg,
            date: formatDate(rec.investigation.since),
            reason: rec.investigation.reason,
            lots: rec.investigation.lotCount,
            n: String(rec.investigation.lotCount),
            orgs: rec.investigation.orgCount,
            m: String(rec.investigation.orgCount),
          })}
        </AlertBanner>
      ) : null}

      {/* Readout strip */}
      <ReadoutStrip
        size="md"
        items={[
          {
            key: 'onHand',
            label: t('readouts.onHand'),
            value: lot.qtyKg,
            unit: 'kg',
            animate: 'roll',
          },
          {
            key: 'in',
            label: ledger?.inKind === 'RECEIVED' ? t('readouts.received') : t('readouts.declared'),
            value: ledger ? formatKg(ledger.inG).replace(' kg', '') : lot.initialQtyKg,
            unit: 'kg',
            animate: 'roll',
          },
          {
            key: 'damaged',
            label: t('readouts.damaged'),
            value: ledger ? formatKg(ledger.damagedG).replace(' kg', '') : '—',
            unit: ledger ? 'kg' : undefined,
          },
          {
            key: 'sampled',
            label: t('readouts.sampled'),
            value: ledger ? formatKg(ledger.sampledG).replace(' kg', '') : '—',
            unit: ledger ? 'kg' : undefined,
          },
          {
            key: 'origin',
            label: t('readouts.origin'),
            value: <span className="text-[13px]">{origin}</span>,
          },
        ]}
      />

      {/* The lot's own ledger */}
      {ledger ? (
        // MassBalanceBar draws its own frame: no card around it (one card level, shell §5).
        <MassBalanceBar inG={BigInt(ledger.inG)} outputs={ledgerLines(ledger)} />
      ) : rec ? (
        <p className="text-text-xs text-fg-muted">{t('noLedger')}</p>
      ) : null}

      {/* Tabs */}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="max-w-full overflow-x-auto overflow-y-hidden">
          <TabsTrigger value="overview">{t('tabs.overview')}</TabsTrigger>
          <TabsTrigger value="lineage">{t('tabs.lineage')}</TabsTrigger>
          <TabsTrigger value="custody">{withCount(t('tabs.custody'), counts.custody)}</TabsTrigger>
          <TabsTrigger value="lab">{withCount(t('tabs.lab'), counts.lab)}</TabsTrigger>
          <TabsTrigger value="qa">{withCount(t('tabs.qa'), counts.qa)}</TabsTrigger>
          <TabsTrigger value="evidence">
            {withCount(t('tabs.evidence'), counts.evidence)}
          </TabsTrigger>
          <TabsTrigger value="history">{t('tabs.history')}</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          <OverviewTab lot={lot} trace={trace} onTab={setTab} />
        </TabsContent>
        <TabsContent value="lineage">
          <LineageTab code={lot.code} />
        </TabsContent>
        <TabsContent value="custody">
          <CustodyTab lot={lot} records={rec} />
        </TabsContent>
        <TabsContent value="lab">
          <LabTab records={rec} />
        </TabsContent>
        <TabsContent value="qa">
          <QaTab records={rec} />
        </TabsContent>
        <TabsContent value="evidence">
          <EvidenceTab lotId={lot.id} canAdd={isHolder} />
        </TabsContent>
        <TabsContent value="history">
          <HistoryTab lotId={lot.id} />
        </TabsContent>
      </Tabs>

      <PublishDialog open={publishOpen} onOpenChange={setPublishOpen} lotId={lot.id} />
      {canAmend && <AmendDialog open={amendOpen} onOpenChange={setAmendOpen} lot={lot} />}
    </div>
  );
}

// ── Overview: mini lineage + latest history ──
function OverviewTab({
  lot,
  trace,
  onTab,
}: {
  lot: Lot;
  trace: { data?: Queries['lineage.trace']['output']; isPending: boolean };
  onTab: (t: string) => void;
}) {
  const t = useTranslations('lots.detail');
  const history = useApiQuery('lot.history', { lotId: lot.id, limit: 5 });
  const tEvent = useEventTitle();
  // Phones: the mini graph stacks its levels vertically instead of being cut off at the sides.
  const narrow = !useMinWidth(768);
  return (
    <div className="grid gap-[16px] lg:grid-cols-2">
      <Card>
        <CardHeader
          title={t('tabs.lineage')}
          aside={
            <button
              type="button"
              onClick={() => {
                onTab('lineage');
              }}
              className="text-text-sm text-fg-muted hover:text-fg"
            >
              {t('openGraph')}
            </button>
          }
        />
        {lot.code === null ? null : trace.isPending ? (
          <SkeletonBlock className="h-[300px] w-full" />
        ) : trace.data && trace.data.nodes.length > 1 ? (
          // Mini graph: one level each way at zoom ≥ 1 (node text ≥ 11 px), no minimap, no second frame.
          <div className="-mx-[16px] h-[440px] border-y border-divider sm:-mx-[20px] md:h-[300px]">
            <LineageGraph
              trace={trace.data}
              className="h-full"
              bare
              minimap={false}
              minZoom={1}
              vertical={narrow}
            />
          </div>
        ) : (
          <EmptyState sketch="empty-root" title={t('lineageEmpty')} />
        )}
      </Card>
      <Card>
        <CardHeader
          title={t('historyCard')}
          aside={
            <button
              type="button"
              onClick={() => {
                onTab('history');
              }}
              className="text-text-sm text-fg-muted hover:text-fg"
            >
              {t('tabs.history')} →
            </button>
          }
        />
        {history.isPending ? (
          <TimelineSkeleton events={4} />
        ) : (
          <FadeUp>
            <Timeline events={toTimeline((history.data?.items ?? []).slice(0, 5), tEvent)} />
          </FadeUp>
        )}
      </Card>
    </div>
  );
}

function useEventTitle() {
  const t = useTranslations('lots.detail.events');
  // Message keys can't contain dots (next-intl nesting): lot.submit → lot_submit.
  return (command: string) => {
    const key = command.replace(/\./g, '_') as 'lot_submit';
    return t.has(key) ? t(key) : command;
  };
}

// ── Lineage: full graph, depth 3 both ways ──
function LineageTab({ code }: { code: string | null }) {
  const t = useTranslations('lots.detail');
  const trace = useApiQuery(
    'lineage.trace',
    { code: code ?? '', direction: 'BOTH', depth: 3 },
    { enabled: code !== null },
  );
  if (!code) return <EmptyState sketch="empty-root" title={t('lineageEmpty')} />;
  return (
    <QueryBoundary query={trace} skeleton={<SkeletonBlock className="h-[520px] w-full" />}>
      {trace.data && trace.data.nodes.length > 1 ? (
        <div className="h-[560px]">
          <LineageGraph trace={trace.data} className="h-full" minimap={false} />
        </div>
      ) : (
        <EmptyState sketch="empty-root" title={t('lineageEmpty')} />
      )}
    </QueryBoundary>
  );
}

// ── Custody ──
type Transfer = LotRecords['transfers'][number];
function CustodyTab({ lot, records }: { lot: Lot; records: LotRecords | undefined }) {
  const t = useTranslations('lots.detail');
  const tStatus = useTranslations('status.transfer');
  if (!records) return <CardSkeleton lines={3} />;
  const columns: ColumnDef<Transfer>[] = [
    {
      id: 'code',
      header: () => t('custody.columns.transfer'),
      meta: { width: '160px' },
      cell: ({ row }) => <span className="font-mono text-[12px]">{row.original.code}</span>,
    },
    {
      id: 'route',
      header: () => t('custody.columns.route'),
      cell: ({ row }) => `${row.original.fromOrg} → ${row.original.toOrg}`,
    },
    {
      id: 'qty',
      header: () => t('custody.columns.quantity'),
      meta: { width: '140px', numeric: true },
      cell: ({ row }) => formatKg(row.original.receivedG ?? row.original.dispatchedG),
    },
    {
      id: 'status',
      header: () => t('custody.columns.status'),
      meta: { width: '180px' },
      cell: ({ row }) => <StatusBadge kind="transfer" value={row.original.status} />,
    },
    {
      id: 'dates',
      header: () => t('custody.columns.dates'),
      meta: { width: '220px' },
      cell: ({ row }) => (
        <span className="font-mono text-[11px] text-fg-muted">
          {formatDate(row.original.dispatchedAt)}
          {row.original.receivedAt ? ` → ${formatDate(row.original.receivedAt)}` : ''}
        </span>
      ),
    },
  ];
  const holders = [
    { org: lot.originOrg.name, since: lot.submittedAt },
    ...records.transfers
      .filter((x) => x.receivedAt)
      .map((x) => ({ org: x.toOrg, since: x.receivedAt })),
  ];
  return (
    <div className="flex flex-col gap-[16px]">
      {records.transfers.length === 0 ? (
        <EmptyState sketch="empty-leaf" title={t('custodyEmpty')} />
      ) : (
        <DataTable
          caption={t('tabs.custody')}
          data={records.transfers}
          columns={columns}
          getRowId={(x) => x.id}
        />
      )}
      <Card>
        <CardHeader title={t('custody.holders')} />
        <ol className="flex flex-col gap-[8px]">
          {holders.map((h, i) => (
            <li key={`${h.org}-${String(i)}`} className="flex items-center gap-[12px] text-text-sm">
              <span className="font-mono text-[11px] text-fg-muted">
                {h.since ? formatDate(h.since) : '—'}
              </span>
              <span className="text-fg">
                {i === 0 ? t('custodyOrigin', { org: h.org }) : h.org}
              </span>
            </li>
          ))}
        </ol>
      </Card>
      <span className="sr-only">{tStatus('RECEIVED')}</span>
    </div>
  );
}

// ── Lab ──
function LabTab({ records }: { records: LotRecords | undefined }) {
  const t = useTranslations('lots.detail');
  if (!records) return <CardSkeleton lines={3} />;
  if (records.testOrders.length === 0)
    return <EmptyState sketch="empty-leaf" title={t('lab.none')} />;
  return (
    <ul className="flex flex-col gap-[12px]">
      {records.testOrders.map((o) => (
        <li key={o.id}>
          <Card className="flex flex-wrap items-center gap-[12px]">
            <span className="font-mono text-[13px] font-medium text-fg">{o.code}</span>
            <StatusBadge kind="order" value={o.status} />
            <span className="text-text-sm text-fg">{o.labOrg}</span>
            <span className="text-text-xs text-fg-muted">
              {o.specName} · {t('lab.pinned', { version: String(o.specVersion) })}
            </span>
            <span className="flex-1" />
            <span className="inline-flex items-center gap-[6px] text-text-xs text-fg-muted">
              {t('lab.latest')}:
              {o.latestResultSet ? (
                <StatusBadge kind="result" value={o.latestResultSet.status} />
              ) : (
                t('noResult')
              )}
            </span>
            <Button asChild variant="ghost" size="sm">
              <Link href={`/app/lab/orders/${encodeURIComponent(o.code)}`}>
                {t('openOrder')} <ExternalLink aria-hidden />
              </Link>
            </Button>
          </Card>
        </li>
      ))}
    </ul>
  );
}

// ── QA ──
type Review = LotRecords['qaReviews'][number];
function QaTab({ records }: { records: LotRecords | undefined }) {
  const t = useTranslations('lots.detail');
  const tDisp = useTranslations('disposition');
  if (!records) return <CardSkeleton lines={3} />;
  if (records.qaReviews.length === 0)
    return <EmptyState sketch="empty-leaf" title={t('qa.none')} />;
  const columns: ColumnDef<Review>[] = [
    {
      id: 'decision',
      header: () => t('qa.columns.decision'),
      meta: { width: '220px' },
      cell: ({ row }) => (
        <span className="inline-flex items-center gap-[8px]">
          <span className="font-mono text-[12px]">{row.original.code}</span>
          <StatusBadge kind="review" value={row.original.status} />
        </span>
      ),
    },
    {
      id: 'allocation',
      header: () => t('qa.columns.allocation'),
      cell: ({ row }) =>
        row.original.allocations.length ? (
          <span className="flex flex-wrap gap-x-[12px] font-mono text-[12px]">
            {row.original.allocations.map((a) => (
              <span key={`${a.kind}-${a.childLotCode ?? ''}`}>
                {tDisp.has(a.kind as 'ACCEPT') ? tDisp(a.kind as 'ACCEPT') : a.kind} {formatKg(a.g)}
              </span>
            ))}
          </span>
        ) : (
          <span className="font-mono text-[12px] text-fg-muted">
            {formatKg(row.original.qtyUnderReviewG)}
          </span>
        ),
    },
    {
      id: 'reason',
      header: () => t('qa.columns.reason'),
      cell: ({ row }) => (
        <span className="line-clamp-2 text-text-sm">{row.original.decisionReason ?? '—'}</span>
      ),
    },
    {
      id: 'decider',
      header: () => t('qa.columns.decider'),
      meta: { width: '200px' },
      cell: ({ row }) =>
        row.original.deciderName && row.original.decidedAt
          ? t('decidedBy', {
              name: row.original.deciderName,
              date: formatDate(row.original.decidedAt),
            })
          : '—',
    },
  ];
  return (
    <DataTable
      caption={t('tabs.qa')}
      data={records.qaReviews}
      columns={columns}
      getRowId={(r) => r.id}
    />
  );
}

// ── Evidence ──
function EvidenceTab({ lotId, canAdd }: { lotId: string; canAdd: boolean }) {
  const t = useTranslations('lots.detail');
  const tErr = useTranslations('errors');
  const list = useApiQuery('evidence.list', { linkedType: 'LOT', linkedId: lotId });
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const org = getOrgId();

  async function supersede(file: File | undefined) {
    if (!file || !target) return;
    setError(null);
    try {
      await uploadEvidence(file, { supersedesId: target });
      await Promise.all([list.refetch(), qc.invalidateQueries({ queryKey: ['lot.get'] })]);
    } catch (e) {
      setError(
        e instanceof ApiError && tErr.has(e.code as 'E_VALIDATION')
          ? tErr(e.code as 'E_VALIDATION')
          : tErr('E_INTERNAL'),
      );
    } finally {
      setTarget(null);
    }
  }

  return (
    <QueryBoundary query={list} skeleton={<CardSkeleton lines={3} />}>
      {(list.data?.items.length ?? 0) === 0 ? (
        <EmptyState sketch="empty-leaf" title={t('evidence.none')} />
      ) : (
        <>
          {error && (
            <p role="alert" className="mb-[8px] text-text-sm text-bad-fg">
              {error}
            </p>
          )}
          <ul className="grid gap-[12px] sm:grid-cols-2 xl:grid-cols-3">
            {(list.data?.items ?? []).map((e) => (
              <li key={e.id}>
                <Card
                  className={cn('flex h-full flex-col gap-[10px]', e.superseded && 'opacity-60')}
                >
                  <div className="flex items-center gap-[10px]">
                    <span className="grid size-[40px] place-items-center rounded-sm bg-bg-subtle">
                      {e.mime === 'application/pdf' ? (
                        <FileText aria-hidden className="size-[20px] text-fg-muted" />
                      ) : (
                        <ImageIcon aria-hidden className="size-[20px] text-fg-muted" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-text-sm font-medium text-fg">
                        {e.fileName}
                      </span>
                      <span className="block text-text-xs text-fg-muted">
                        {t('evidence.uploaded', {
                          name: e.uploaderName,
                          date: formatStamp(e.createdAt),
                        })}
                      </span>
                    </span>
                  </div>
                  <div className="mt-auto flex flex-wrap items-center gap-[8px]">
                    <EvidenceBadge kind="DECLARED" />
                    {e.superseded && (
                      <span className="font-mono text-[11px] text-fg-muted">{t('replaced')}</span>
                    )}
                    <span className="flex-1" />
                    <Button
                      asChild
                      variant="ghost"
                      size="icon"
                      aria-label={t('download', { name: e.fileName })}
                    >
                      <a href={`/api/evidence/${e.id}/download${org ? `?org=${org}` : ''}`}>
                        <Download aria-hidden />
                      </a>
                    </Button>
                    {canAdd && !e.superseded && (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t('evidence.supersede')}
                        title={t('evidence.supersede')}
                        onClick={() => {
                          setTarget(e.id);
                          input.current?.click();
                        }}
                      >
                        <RefreshCw aria-hidden />
                      </Button>
                    )}
                  </div>
                </Card>
              </li>
            ))}
          </ul>
          <input
            ref={input}
            type="file"
            accept={ACCEPT}
            hidden
            onChange={(ev) => {
              void supersede(ev.target.files?.[0]);
              ev.target.value = '';
            }}
          />
        </>
      )}
    </QueryBoundary>
  );
}

// ── History ──
function HistoryTab({ lotId }: { lotId: string }) {
  const history = useApiQuery('lot.history', { lotId, limit: 100 });
  const tEvent = useEventTitle();
  return (
    <QueryBoundary query={history} skeleton={<TimelineSkeleton events={6} />}>
      <Card>
        <FadeUp>
          <Timeline events={toTimeline(history.data?.items ?? [], tEvent)} />
        </FadeUp>
      </Card>
    </QueryBoundary>
  );
}

// ── Dialogs ──
function PublishDialog({
  open,
  onOpenChange,
  lotId,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  lotId: string;
}) {
  const t = useTranslations('lots.detail.publish');
  const tCommon = useTranslations('common');
  const tErr = useTranslations('errors');
  const [key] = useIdempotencyKey();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [path, setPath] = useState<string | null>(null);
  async function publish() {
    setBusy(true);
    setError(null);
    try {
      const { data, receipt } = await apiCommand(
        'passport.publish',
        { lotId },
        { idempotencyKey: key },
      );
      commandBus.emit({ name: 'passport.publish', receipt });
      await qc.invalidateQueries({ queryKey: ['lot.history'] });
      setPath(data.path);
      notify.success(t('published'));
    } catch (e) {
      setError(
        e instanceof ApiError && tErr.has(e.code as 'E_VALIDATION')
          ? tErr(e.code as 'E_VALIDATION')
          : tErr('E_INTERNAL'),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) setPath(null);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('body')}</DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="text-text-sm text-bad-fg">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button
            variant="secondary"
            onClick={() => {
              onOpenChange(false);
            }}
          >
            {tCommon('close')}
          </Button>
          {path ? (
            <Button asChild>
              <a href={path} target="_blank" rel="noreferrer">
                {t('view')} <ExternalLink aria-hidden />
              </a>
            </Button>
          ) : (
            <Button loading={busy} onClick={() => void publish()}>
              {t('confirm')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AmendDialog({
  open,
  onOpenChange,
  lot,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  lot: Extract<Lot, { view: 'OWN' }>;
}) {
  const t = useTranslations('lots.detail.amend');
  const tCreate = useTranslations('lots.create');
  const tCommon = useTranslations('common');
  const tErr = useTranslations('errors');
  const [key, rotateKey] = useIdempotencyKey();
  const qc = useQueryClient();
  const sites = useSites();
  const [reason, setReason] = useState('');
  const [harvestDate, setHarvestDate] = useState(lot.harvestDate ?? '');
  const [siteId, setSiteId] = useState(lot.site?.id ?? '');
  const [collectors, setCollectors] = useState(lot.collectorNames.join(', '));
  const [notes, setNotes] = useState(lot.notes ?? '');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const today = todayInIndia();
  const reasonError = touched && reason.trim().length < 3 ? t('reasonHint') : null;

  async function save() {
    setTouched(true);
    if (reason.trim().length < 3) return;
    const names = collectors
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const changes = {
      ...(harvestDate && harvestDate !== lot.harvestDate && { harvestDate }),
      ...(siteId && siteId !== lot.site?.id && { siteId }),
      ...(names.join('|') !== lot.collectorNames.join('|') && { collectorNames: names }),
      ...(notes.trim() !== (lot.notes ?? '') && { notes: notes.trim() || null }),
    };
    setBusy(true);
    setError(null);
    try {
      const { receipt } = await apiCommand(
        'lot.amend',
        { lotId: lot.id, reason: reason.trim(), ...changes },
        { idempotencyKey: key },
      );
      commandBus.emit({ name: 'lot.amend', receipt });
      await Promise.all(
        ['lot.get', 'lot.history', 'lot.list'].map((k) => qc.invalidateQueries({ queryKey: [k] })),
      );
      rotateKey();
      notify.success(t('saved'));
      onOpenChange(false);
      setReason('');
      setTouched(false);
    } catch (e) {
      setError(
        e instanceof ApiError && tErr.has(e.code as 'E_VALIDATION')
          ? tErr(e.code as 'E_VALIDATION')
          : tErr('E_INTERNAL'),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('body')}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-[12px]">
          <div className="grid gap-[12px] sm:grid-cols-2">
            <FormField label={tCreate('fields.collectionDate')}>
              {(a11y) => (
                <Input
                  {...a11y}
                  type="date"
                  max={today}
                  value={harvestDate}
                  onChange={(e) => {
                    setHarvestDate(e.target.value);
                  }}
                  className="font-mono"
                />
              )}
            </FormField>
            <FormField label={tCreate('fields.site')}>
              {(a11y) => (
                <Select value={siteId} onValueChange={setSiteId}>
                  <SelectTrigger {...a11y} className="w-full">
                    <SelectValue placeholder={tCreate('sitePlaceholder')} />
                  </SelectTrigger>
                  <SelectContent>
                    {(sites.data?.items ?? []).map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name} · {s.district}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
          </div>
          <FormField label={tCreate('fields.collectors')}>
            {(a11y) => (
              <Input
                {...a11y}
                value={collectors}
                onChange={(e) => {
                  setCollectors(e.target.value);
                }}
              />
            )}
          </FormField>
          <FormField label={tCreate('fields.notes')}>
            {(a11y) => (
              <Textarea
                {...a11y}
                rows={3}
                maxLength={1000}
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                }}
              />
            )}
          </FormField>
          <FormField label={t('reason')} required hint={t('reasonHint')} error={reasonError}>
            {(a11y) => (
              <Input
                {...a11y}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                }}
              />
            )}
          </FormField>
          {error && (
            <p role="alert" className="text-text-sm text-bad-fg">
              {error}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button
            variant="secondary"
            onClick={() => {
              onOpenChange(false);
            }}
          >
            {tCommon('cancel')}
          </Button>
          <Button loading={busy} onClick={() => void save()}>
            {t('save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
