'use client';

// Lots list (screen 07, `/app/lots`): sticky filter bar (search 250 ms, status multi-select default
// "not depleted", material combobox, site select, alert chips) synced to the URL; DataTable with 7
// columns + selection; floating bulk bar (Merge selected / Request test); CSV export of the loaded
// rows (max 500). Sorting (Updated default desc, Quantity, Code) re-orders the loaded rows.
// < 768 px the rows become cards.
import { useInfiniteQuery, type InfiniteData } from '@tanstack/react-query';
import { ArrowDown, Download, Plus, X } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState } from 'react';

import { DataTable } from '@/components/domain/DataTable';
import { MaterialCombobox } from '@/components/domain/MaterialCombobox';
import { ReadoutStrip } from '@/components/domain/ReadoutStrip';
import { SpecimenChip } from '@/components/domain/SpecimenChip';
import { StatusBadge } from '@/components/domain/StatusBadge';
import { NumberRoll } from '@/components/motion/NumberRoll';
import { PageHeader } from '@/components/shell/PageHeader';
import { useActiveMembership } from '@/components/shell/useActiveMembership';
import { EmptyState } from '@/components/states/EmptyState';
import { QueryBoundary } from '@/components/states/QueryBoundary';
import { TableSkeleton } from '@/components/states/Skeletons';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useSites } from '@/features/catalog/hooks';
import { apiQuery, type ApiError } from '@/lib/api/client';
import { useApiQuery } from '@/lib/api/hooks';
import { keyOf } from '@/lib/api/queryKeys';
import { downloadText, toCsv } from '@/lib/csv';
import { formatAge, formatStamp } from '@/lib/format/date';
import { formatKg } from '@/lib/format/qty';
import { Link, usePathname, useRouter } from '@/lib/i18n/navigation';
import { notify } from '@/lib/toast';
import { useMinWidth } from '@/lib/useMinWidth';
import { cn } from '@/lib/utils';
import { LotStatus, type LotView } from '@herbproof/shared';

import {
  DEFAULT_FILTERS,
  hasActiveFilters,
  parseFilters,
  serializeFilters,
  toListInput,
  type LotFilters,
  type LotSort,
} from './filters';
import { LotPreviewRail } from './LotPreviewRail';

import type { Queries } from '@/lib/api/registry';
import type { ColumnDef } from '@tanstack/react-table';

const CSV_MAX = 500;
/** Table (~700 px with the rail open) + 16 px gap + 340 px rail. */
const RAIL_MIN_LIST_WIDTH = 1060;
type ListPage = Queries['lot.list']['output'];
const STATUSES = Object.values(LotStatus) as LotStatus[];

export const lotHref = (l: Pick<LotView, 'code' | 'id' | 'status'>) =>
  l.status === 'DRAFT' || !l.code
    ? `/app/lots/${l.id}/edit`
    : `/app/lots/${encodeURIComponent(l.code)}`;

function useUrlFilters(): [LotFilters, (next: LotFilters) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const filters = useMemo(() => parseFilters(new URLSearchParams(params.toString())), [params]);
  const set = (next: LotFilters) => {
    const qs = serializeFilters(next);
    router.replace(`${pathname}${qs ? `?${qs}` : ''}`, { scroll: false });
  };
  return [filters, set];
}

function sortRows(rows: readonly LotView[], sort: LotSort, dir: 'asc' | 'desc'): LotView[] {
  const sign = dir === 'asc' ? 1 : -1;
  const cmp = (a: LotView, b: LotView): number => {
    if (sort === 'qty') {
      const d = BigInt(a.qtyG) - BigInt(b.qtyG);
      return d === 0n ? 0 : d > 0n ? 1 : -1;
    }
    if (sort === 'code') return (a.code ?? '').localeCompare(b.code ?? '');
    return a.updatedAt.localeCompare(b.updatedAt);
  };
  return [...rows].sort((a, b) => sign * cmp(a, b));
}

export function LotsListPage() {
  const t = useTranslations('lots');
  const tStatus = useTranslations('status.lot');
  const tPart = useTranslations('lots.part');
  const tForm = useTranslations('lots.form');
  const tTable = useTranslations('dataTable');
  const tShell = useTranslations('shell');
  const summary = useApiQuery('lot.summary', {});
  // Master-detail needs ≥ 1280 px *and* room: the five-column table needs ~700 px next to the
  // 340 px rail. At 1280 with the sidebar expanded the list area is ~984 px, so the rail waits
  // (rows open the lot); with the sidebar collapsed, or at 1440, it shows.
  const viewportWide = useMinWidth(1280);
  const listArea = useRef<HTMLDivElement>(null);
  const [listW, setListW] = useState(0);
  useEffect(() => {
    const el = listArea.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      setListW(el.getBoundingClientRect().width);
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
    };
  });
  const wide = viewportWide && listW >= RAIL_MIN_LIST_WIDTH;
  const [previewId, setPreviewId] = useState<string | null>(null);
  // The preview rail sits between the sticky filter bar and the Copilot bar: track the bar's height
  // (it grows when filter chips appear).
  const filterBar = useRef<HTMLDivElement>(null);
  const [filterBarH, setFilterBarH] = useState(64);
  useEffect(() => {
    const el = filterBar.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      setFilterBarH(el.getBoundingClientRect().height);
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
    };
  }, []);
  const router = useRouter();
  const { membership, ready } = useActiveMembership();
  const [filters, setFilters] = useUrlFilters();
  const [search, setSearch] = useState(filters.q);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const sites = useSites();

  // Search: 250 ms debounce into the URL.
  useEffect(() => {
    if (search === filters.q) return;
    const id = setTimeout(() => {
      setFilters({ ...filters, q: search });
    }, 250);
    return () => {
      clearTimeout(id);
    };
  }, [search, filters, setFilters]);

  const input = toListInput(filters);
  const q = useInfiniteQuery<
    ListPage,
    ApiError,
    InfiniteData<ListPage>,
    ReturnType<typeof keyOf<'lot.list'>>,
    string
  >({
    queryKey: keyOf('lot.list', input),
    queryFn: ({ pageParam, signal }) =>
      apiQuery('lot.list', { ...input, ...(pageParam && { cursor: pageParam }) }, { signal }),
    initialPageParam: '',
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: ready,
  });
  const loaded = useMemo(() => q.data?.pages.flatMap((p) => p.items) ?? [], [q.data]);
  const inputCounts = useMemo(
    () =>
      Object.assign({}, ...(q.data?.pages.map((p) => p.inputCounts) ?? [])) as Record<
        string,
        number
      >,
    [q.data],
  );
  const rows = useMemo(
    () => sortRows(loaded, filters.sort, filters.dir),
    [loaded, filters.sort, filters.dir],
  );

  // Preview rail: the selected row, else the first one.
  const preview = rows.find((r) => r.id === previewId) ?? rows[0] ?? null;

  // Selection follows the loaded rows (a filter change drops rows that are gone).
  const selectedRows = rows.filter((r) => selected.has(r.id));
  const canMerge =
    selectedRows.length >= 2 &&
    selectedRows.every((r) => r.status === 'ACTIVE') &&
    new Set(selectedRows.map((r) => r.material.id)).size === 1;
  const toggle = (id: string, on: boolean) => {
    setSelected((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  };

  const holder = (l: LotView) =>
    l.holderOrg.id === membership?.orgId ? t('list.you') : l.holderOrg.name;
  const origin = (l: LotView) =>
    l.originType === 'SOURCE'
      ? t('origin.SOURCE', { site: l.site?.district ?? l.site?.state ?? '—' })
      : t('origin.DERIVED', { count: inputCounts[l.id] ?? 0, n: String(inputCounts[l.id] ?? 0) });
  const materialName = (l: LotView) => l.material.commonNames[0] ?? l.material.botanicalName;

  const sortHeader = (key: LotSort, label: string, numeric = false) => {
    const active = filters.sort === key;
    return (
      <button
        type="button"
        aria-label={t('list.sortBy', { column: label })}
        aria-pressed={active}
        onClick={() => {
          setFilters({
            ...filters,
            sort: key,
            dir: active
              ? filters.dir === 'desc'
                ? 'asc'
                : 'desc'
              : key === 'code'
                ? 'asc'
                : 'desc',
          });
        }}
        className={cn(
          'inline-flex items-center gap-[4px] uppercase hover:text-fg',
          numeric && 'flex-row-reverse',
          active && 'text-fg',
        )}
      >
        {label}
        <ArrowDown
          aria-hidden
          className={cn(
            'size-[12px] transition-transform duration-[180ms] ease-[var(--ease-out)] reduced:transition-none',
            !active && 'opacity-0',
            active && filters.dir === 'asc' && 'rotate-180',
          )}
        />
      </button>
    );
  };

  const columns: ColumnDef<LotView>[] = [
    {
      id: 'select',
      meta: { width: '40px' },
      header: () => (
        <Checkbox
          aria-label={t('list.selectAll')}
          checked={rows.length > 0 && selectedRows.length === rows.length}
          onCheckedChange={(c) => {
            setSelected(c === true ? new Set(rows.map((r) => r.id)) : new Set());
          }}
        />
      ),
      cell: ({ row }) => (
        // The row is clickable: keep the checkbox click from opening the lot.
        <span
          onClick={(e) => {
            e.stopPropagation();
          }}
          onKeyDown={(e) => {
            e.stopPropagation();
          }}
          role="presentation"
        >
          <Checkbox
            aria-label={t('list.select', { code: row.original.code ?? tStatus('DRAFT') })}
            checked={selected.has(row.original.id)}
            onCheckedChange={(c) => {
              toggle(row.original.id, c === true);
            }}
          />
        </span>
      ),
    },
    {
      id: 'code',
      meta: { width: '200px' },
      header: () => sortHeader('code', t('list.columns.code')),
      cell: ({ row }) => (
        <SpecimenChip
          code={row.original.code ?? tStatus('DRAFT')}
          alert={row.original.alert === 'NONE' ? null : row.original.alert}
          href={null}
        />
      ),
    },
    {
      id: 'material',
      header: () => t('list.columns.material'),
      cell: ({ row }) => (
        // The full botanical name stays readable (wraps); the part/form chip gets its own line.
        <span className="flex min-w-0 flex-col items-start gap-[2px] py-[6px]">
          <span className="font-medium">{materialName(row.original)}</span>
          <i className="text-text-xs text-fg-muted">{row.original.material.botanicalName}</i>
          <span className="whitespace-nowrap rounded-xs border border-border px-[6px] py-px text-text-2xs text-fg-muted">
            {tPart(row.original.material.plantPart)} · {tForm(row.original.form)}
          </span>
        </span>
      ),
    },
    {
      id: 'qty',
      meta: { width: '140px', numeric: true },
      header: () => sortHeader('qty', t('list.columns.quantity'), true),
      cell: ({ row }) => formatKg(row.original.qtyG),
    },
    {
      id: 'status',
      meta: { width: '140px' },
      header: () => t('list.columns.status'),
      cell: ({ row }) => <StatusBadge kind="lot" value={row.original.status} />,
    },
    {
      id: 'holder',
      meta: { width: '180px' },
      header: () => t('list.columns.holder'),
      cell: ({ row }) => <span className="block truncate">{holder(row.original)}</span>,
    },
    {
      id: 'origin',
      meta: { width: '160px' },
      header: () => t('list.columns.origin'),
      cell: ({ row }) => (
        <span className="block truncate font-mono text-[11px] text-fg-muted">
          {origin(row.original)}
        </span>
      ),
    },
    {
      id: 'updated',
      meta: { width: '120px', numeric: true },
      header: () => sortHeader('updated', t('list.columns.updated'), true),
      cell: ({ row }) => (
        <span title={formatStamp(row.original.updatedAt)} className="text-[11px] text-fg-muted">
          {formatAge(row.original.updatedAt)}
        </span>
      ),
    },
  ];

  const exportCsv = () => {
    const out = rows.slice(0, CSV_MAX);
    const csv = toCsv(
      [
        'code',
        'material',
        'botanical_name',
        'plant_part',
        'form',
        'qty_kg',
        'status',
        'alert',
        'holder',
        'origin',
        'updated_at',
      ],
      out.map((l) => [
        l.code ?? '',
        materialName(l),
        l.material.botanicalName,
        l.material.plantPart,
        l.form,
        l.qtyKg,
        l.status,
        l.alert,
        l.holderOrg.name,
        origin(l),
        l.updatedAt,
      ]),
    );
    downloadText(`${t('list.csvName')}-${new Date().toISOString().slice(0, 10)}.csv`, csv);
    notify.success(t('list.exported', { count: out.length, n: String(out.length) }));
  };

  const active = hasActiveFilters(filters);
  const clearAll = () => {
    setSearch('');
    setFilters({ ...DEFAULT_FILTERS, sort: filters.sort, dir: filters.dir });
  };
  const siteName = (id: string) =>
    sites.data?.items.find((s) => s.id === id)?.name ?? id.slice(0, 8);
  const chips: { key: string; label: string; clear: () => void }[] = [
    ...(filters.q.trim()
      ? [
          {
            key: 'q',
            label: `"${filters.q.trim()}"`,
            clear: () => {
              setSearch('');
              setFilters({ ...filters, q: '' });
            },
          },
        ]
      : []),
    ...filters.status.map((s) => ({
      key: `s-${s}`,
      label: tStatus(s),
      clear: () => {
        setFilters({ ...filters, status: filters.status.filter((x) => x !== s) });
      },
    })),
    ...(filters.materialId
      ? [
          {
            key: 'm',
            label: t('list.filters.material'),
            clear: () => {
              setFilters({ ...filters, materialId: null });
            },
          },
        ]
      : []),
    ...(filters.siteId
      ? [
          {
            key: 'site',
            label: siteName(filters.siteId),
            clear: () => {
              setFilters({ ...filters, siteId: null });
            },
          },
        ]
      : []),
    ...(filters.alert
      ? [
          {
            key: 'a',
            label:
              filters.alert === 'RECALLED'
                ? t('list.filters.recalled')
                : t('list.filters.investigation'),
            clear: () => {
              setFilters({ ...filters, alert: null });
            },
          },
        ]
      : []),
  ];

  const countText = q.hasNextPage
    ? t('list.countMore', { n: String(rows.length) })
    : t('list.count', { count: rows.length, n: String(rows.length) });

  return (
    <>
      <PageHeader
        kicker={tShell('kicker.inventory')}
        title={t('list.title')}
        description={t('list.description')}
        actions={
          <>
            <Button
              variant="secondary"
              icon={<Download aria-hidden />}
              onClick={exportCsv}
              disabled={rows.length === 0}
            >
              {t('list.exportCsv')}
            </Button>
            <Button asChild icon={<Plus aria-hidden />}>
              <Link href="/app/lots/new">
                <Plus aria-hidden />
                {t('list.new')}
              </Link>
            </Button>
          </>
        }
      />

      {/* Summary strip: whole-org totals; a count applies its filter. */}
      {summary.data && (
        <ReadoutStrip
          className="mb-[12px]"
          size="md"
          label={t('list.summary.label')}
          items={[
            {
              key: 'onHand',
              label: t('list.summary.onHand'),
              value: formatKg(summary.data.onHandG).replace(' kg', ''),
              unit: 'kg',
              animate: 'roll',
            },
            {
              key: 'active',
              label: t('list.summary.active'),
              value: String(summary.data.active),
              animate: 'roll',
              onSelect: () => {
                setFilters({ ...filters, status: ['ACTIVE'], alert: null });
              },
            },
            {
              key: 'inTransit',
              label: t('list.summary.inTransit'),
              value: String(summary.data.inTransit),
              animate: 'roll',
              onSelect: () => {
                setFilters({ ...filters, status: ['IN_TRANSIT'], alert: null });
              },
            },
            {
              key: 'flagged',
              label: t('list.summary.flagged'),
              value: (
                <span className={summary.data.flagged > 0 ? 'text-bad-fg' : undefined}>
                  {String(summary.data.flagged)}
                </span>
              ),
              onSelect: () => {
                // FLAGGED counts depleted lots too: list every status so the count matches.
                setFilters({ ...filters, status: STATUSES, alert: 'UNDER_INVESTIGATION' });
              },
            },
          ]}
        />
      )}

      {/* Filter bar (sticky under the top bar) */}
      <div
        ref={filterBar}
        className="sticky top-[56px] z-[5] -mx-[16px] mb-[12px] border-b border-divider bg-bg-canvas/95 px-[16px] py-[8px] backdrop-blur-[2px] md:-mx-[24px] md:px-[24px]"
      >
        <div className="flex flex-wrap items-center gap-[8px]">
          <Input
            type="search"
            aria-label={t('list.search')}
            placeholder={t('list.search')}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
            }}
            className="w-full md:w-[280px]"
          />
          <StatusFilter
            value={filters.status}
            onChange={(status) => {
              setFilters({ ...filters, status });
            }}
          />
          <MaterialCombobox
            value={filters.materialId}
            onChange={(id) => {
              setFilters({ ...filters, materialId: id });
            }}
            placeholder={t('list.filters.material')}
            allLabel={t('list.filters.allMaterials')}
            searchPlaceholder={t('list.filters.materialSearch')}
            emptyText={t('list.filters.noMaterial')}
            aria-label={t('list.filters.material')}
            className="w-[200px]"
          />
          <Select
            value={filters.siteId ?? '__all'}
            onValueChange={(v) => {
              setFilters({ ...filters, siteId: v === '__all' ? null : v });
            }}
          >
            <SelectTrigger aria-label={t('list.filters.site')} className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all">{t('list.filters.allSites')}</SelectItem>
              {(sites.data?.items ?? []).map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <ToggleChip
            pressed={filters.alert === 'UNDER_INVESTIGATION'}
            onToggle={(on) => {
              setFilters({ ...filters, alert: on ? 'UNDER_INVESTIGATION' : null });
            }}
            tone="investigation"
          >
            {t('list.filters.investigation')}
          </ToggleChip>
          <ToggleChip
            pressed={filters.alert === 'RECALLED'}
            onToggle={(on) => {
              setFilters({ ...filters, alert: on ? 'RECALLED' : null });
            }}
            tone="recalled"
          >
            {t('list.filters.recalled')}
          </ToggleChip>
          <span aria-live="polite" className="ml-auto font-mono text-[11px] text-fg-muted tnum">
            {q.data ? (
              <>
                <NumberRoll value={String(rows.length)} className="sr-only" />
                {countText}
              </>
            ) : null}
          </span>
        </div>
        {chips.length > 0 && (
          <div className="mt-[8px] flex flex-wrap items-center gap-[6px]">
            {chips.map((c) => (
              <span
                key={c.key}
                className="inline-flex h-[24px] items-center gap-[4px] rounded-pill border border-border bg-bg-card pl-[10px] pr-[4px] text-text-xs text-fg"
              >
                {c.label}
                <button
                  type="button"
                  aria-label={t('list.filters.remove', { label: c.label })}
                  onClick={c.clear}
                  className="grid size-[18px] place-items-center rounded-pill text-fg-muted hover:bg-bg-subtle hover:text-fg"
                >
                  <X aria-hidden className="size-[12px]" />
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={clearAll}
              className="text-text-xs text-fg-muted underline-offset-[3px] hover:text-fg hover:underline"
            >
              {t('list.filters.clearAll')}
            </button>
          </div>
        )}
      </div>

      <QueryBoundary
        query={q}
        skeleton={
          <TableSkeleton
            rows={8}
            widths={['40px', '200px', '30%', '140px', '140px', '180px', '160px', '120px']}
          />
        }
      >
        {rows.length === 0 ? (
          active ? (
            <EmptyState
              sketch="empty-leaf"
              title={t('list.emptyFiltered.title')}
              action={
                <Button variant="secondary" onClick={clearAll}>
                  {t('list.emptyFiltered.action')}
                </Button>
              }
            />
          ) : (
            <EmptyState
              sketch="empty-root"
              title={t('list.empty.title')}
              action={
                <Button asChild>
                  <Link href="/app/lots/new">{t('list.empty.action')}</Link>
                </Button>
              }
            />
          )
        ) : (
          <>
            <div ref={listArea} className="flex items-start gap-[16px] max-md:hidden">
              <DataTable
                className="min-w-0 flex-[3]"
                caption={t('list.title')}
                data={rows}
                columns={columns}
                getRowId={(l) => l.id}
                selectedIds={selected}
                // ≥ 1280: click / ↑ ↓ select for the preview rail, Enter or double-click opens.
                selectedId={wide ? (preview?.id ?? null) : null}
                hiddenColumns={wide ? ['holder', 'origin'] : []}
                onRowClick={(l) => {
                  if (wide) setPreviewId(l.id);
                  else router.push(lotHref(l));
                }}
                onRowOpen={
                  wide
                    ? (l) => {
                        router.push(lotHref(l));
                      }
                    : undefined
                }
                hasMore={q.hasNextPage}
                onLoadMore={() => void q.fetchNextPage()}
                loadingMore={q.isFetchingNextPage}
              />
              {wide && preview && (
                <div className="w-[340px] shrink-0 self-stretch">
                  <LotPreviewRail
                    top={56 + filterBarH + 12}
                    lot={preview}
                    href={lotHref(preview)}
                    holder={holder(preview)}
                    origin={origin(preview)}
                  />
                </div>
              )}
            </div>
            <ul className="flex flex-col gap-[8px] md:hidden">
              {rows.map((l) => (
                <li key={l.id}>
                  <Link
                    href={lotHref(l)}
                    className="flex flex-col gap-[6px] rounded-md border border-border bg-bg-card p-[12px]"
                  >
                    <span className="flex items-center justify-between gap-[8px]">
                      <SpecimenChip
                        code={l.code ?? tStatus('DRAFT')}
                        alert={l.alert === 'NONE' ? null : l.alert}
                        href={null}
                      />
                      <StatusBadge kind="lot" value={l.status} />
                    </span>
                    <span className="truncate text-text-sm text-fg">
                      <span className="font-medium">{materialName(l)}</span>{' '}
                      <i className="text-text-xs text-fg-muted">{l.material.botanicalName}</i>
                    </span>
                    <span className="flex items-center justify-between font-mono text-[12px] text-fg-muted">
                      <span className="text-fg tnum">{formatKg(l.qtyG)}</span>
                      <span className="truncate">{holder(l)}</span>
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

      {selectedRows.length > 0 && (
        <div
          role="region"
          aria-label={t('list.bulk.selected', { n: String(selectedRows.length) })}
          className="fixed bottom-[96px] left-1/2 z-[20] flex -translate-x-1/2 items-center gap-[12px] rounded-lg border border-border bg-bg-card px-[16px] py-[10px] shadow-2 max-md:bottom-[150px]"
        >
          <span className="font-mono text-[12px] text-fg tnum">
            {t('list.bulk.selected', { n: String(selectedRows.length) })}
          </span>
          <Button
            size="sm"
            disabled={!canMerge}
            title={canMerge ? undefined : t('list.bulk.mergeRule')}
            onClick={() => {
              router.push(
                `/app/operations/new?type=merge&lots=${selectedRows.map((r) => r.code ?? r.id).join(',')}`,
              );
            }}
          >
            {t('list.bulk.merge')}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              router.push(
                `/app/samples?request=${selectedRows.map((r) => r.code ?? r.id).join(',')}`,
              );
            }}
          >
            {t('list.bulk.requestTest')}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t('list.bulk.clear')}
            onClick={() => {
              setSelected(new Set());
            }}
          >
            <X aria-hidden />
          </Button>
        </div>
      )}
    </>
  );
}

function StatusFilter({
  value,
  onChange,
}: {
  value: LotStatus[];
  onChange: (v: LotStatus[]) => void;
}) {
  const t = useTranslations('lots.list.filters');
  const tStatus = useTranslations('status.lot');
  // The default (nothing picked) is "everything except DEPLETED": show those boxes checked.
  const effective = value.length ? value : STATUSES.filter((s) => s !== 'DEPLETED');
  const label = value.length
    ? t('statusSome', { count: value.length, n: String(value.length) })
    : t('statusDefault');
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="secondary" className="h-[36px]" aria-label={`${t('status')}: ${label}`}>
          <span className="text-fg-muted">{t('status')}</span> {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[220px] border border-border bg-bg-card p-[8px]">
        <ul className="flex flex-col">
          {STATUSES.map((s) => (
            <li key={s}>
              <label className="flex h-[32px] cursor-pointer items-center gap-[8px] rounded-sm px-[8px] text-text-sm hover:bg-bg-subtle">
                <Checkbox
                  checked={effective.includes(s)}
                  onCheckedChange={(c) => {
                    const next = c === true ? [...effective, s] : effective.filter((x) => x !== s);
                    // Back to the default set = no status filter in the URL.
                    const isDefault =
                      next.length === STATUSES.length - 1 && !next.includes('DEPLETED');
                    onChange(isDefault ? [] : STATUSES.filter((x) => next.includes(x)));
                  }}
                />
                {tStatus(s)}
              </label>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

/** Alert filter chip: press + fill wipe from the left (180 ms, MI-04 style; reduced → instant). */
function ToggleChip({
  pressed,
  onToggle,
  tone,
  children,
}: {
  pressed: boolean;
  onToggle: (on: boolean) => void;
  tone: 'investigation' | 'recalled';
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => {
        onToggle(!pressed);
      }}
      className={cn(
        'relative isolate inline-flex h-[32px] items-center overflow-hidden rounded-pill border px-[12px] text-text-xs font-medium transition-[color,border-color,transform] duration-[var(--dur-1)] active:scale-[0.98] reduced:active:scale-100',
        pressed
          ? tone === 'investigation'
            ? 'border-dashed border-saffron text-bad-fg'
            : 'border-bad-border text-bad-fg'
          : 'border-border text-fg-muted hover:text-fg',
      )}
    >
      <span
        aria-hidden
        className={cn(
          '-z-[1] absolute inset-0 origin-left transition-transform duration-[180ms] ease-[var(--ease-out)] reduced:transition-none',
          tone === 'investigation' ? 'bg-inv-bg' : 'bg-bad-bg',
          pressed ? 'scale-x-100' : 'scale-x-0',
        )}
      />
      {children}
    </button>
  );
}
