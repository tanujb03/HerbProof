'use client';

// DataTable<T> (DS §9.12): TanStack Table v8. Sticky 36 px header (bg-subtle, mono 2xs uppercase,
// muted); 40 px rows with hairline dividers; hover bg-canvas; selected row = 2 px lime left bar;
// numeric columns right-aligned mono (`meta.numeric`); empty → the EmptyState passed in; cursor
// pagination with a full-width "Load more" + "Showing 25 of 25+". `selectedIds` marks several rows
// (bulk selection); rows use the MI-09 hover (lime inset bar).
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type RowData,
} from '@tanstack/react-table';
import { useTranslations } from 'next-intl';

import { rowHoverClass } from '@/components/motion/RowHover';
import { TableSkeleton } from '@/components/states/Skeletons';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import type { KeyboardEvent, ReactNode } from 'react';

declare module '@tanstack/react-table' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    /** Right-aligned tabular mono cell. */
    numeric?: boolean;
    /** Fixed width, e.g. '120px' or '20%'. */
    width?: string;
  }
}

export interface DataTableProps<T> {
  data: readonly T[];
  columns: ColumnDef<T>[];
  getRowId: (row: T) => string;
  caption: string;
  onRowClick?: (row: T) => void;
  /** Master-detail: click / ↑ ↓ select via onRowClick, Enter or a double-click opens. */
  onRowOpen?: (row: T) => void;
  /** Hide columns by id (e.g. Holder and Origin while the preview rail is open). */
  hiddenColumns?: readonly string[];
  selectedId?: string | null;
  /** Rows checked for a bulk action (kept separate from the single `selectedId`). */
  selectedIds?: ReadonlySet<string>;
  loading?: boolean;
  empty?: ReactNode;
  hasMore?: boolean;
  onLoadMore?: () => void;
  loadingMore?: boolean;
  /** Rows in the whole list when the server knows it ("Showing 12 of 38"). */
  total?: number;
  className?: string;
}

export function DataTable<T>({
  data,
  columns,
  getRowId,
  caption,
  onRowClick,
  onRowOpen,
  hiddenColumns,
  selectedId,
  selectedIds,
  loading = false,
  empty,
  hasMore = false,
  onLoadMore,
  loadingMore = false,
  total,
  className,
}: DataTableProps<T>) {
  const t = useTranslations('dataTable');
  // TanStack Table returns functions that change every render; the compiler can't memoise them.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data as T[],
    columns,
    getRowId: (row) => getRowId(row),
    getCoreRowModel: getCoreRowModel(),
    state: {
      columnVisibility: Object.fromEntries((hiddenColumns ?? []).map((id) => [id, false])),
    },
  });

  if (loading)
    return (
      <TableSkeleton
        widths={columns.map((c) => c.meta?.width ?? `${Math.floor(80 / columns.length)}%`)}
      />
    );

  const rows = table.getRowModel().rows;
  const activate = (row: T) => () => onRowClick?.(row);
  const onKey = (row: T) => (e: KeyboardEvent<HTMLTableRowElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      (onRowOpen ?? onRowClick)?.(row);
    } else if (onRowOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      // Master-detail: arrows move the focus and the selection to the next / previous row.
      e.preventDefault();
      const next = (
        e.key === 'ArrowDown'
          ? e.currentTarget.nextElementSibling
          : e.currentTarget.previousElementSibling
      ) as HTMLTableRowElement | null;
      const idx = next?.dataset.index;
      if (next && idx !== undefined) {
        next.focus();
        const r = rows[Number(idx)];
        if (r) onRowClick?.(r.original);
      }
    }
  };

  return (
    <div className={cn('flex flex-col gap-[8px]', className)}>
      <div className="overflow-auto rounded-md border border-border bg-bg-card">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 z-[1]">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id} className="h-[36px] bg-bg-subtle">
                {hg.headers.map((h) => (
                  <th
                    key={h.id}
                    scope="col"
                    style={
                      h.column.columnDef.meta?.width
                        ? { width: h.column.columnDef.meta.width }
                        : undefined
                    }
                    className={cn(
                      'px-[12px] font-mono text-text-2xs font-normal uppercase tracking-[0.08em] text-fg-muted',
                      h.column.columnDef.meta?.numeric && 'text-right',
                    )}
                  >
                    {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length}>{empty}</td>
              </tr>
            ) : (
              rows.map((row, index) => {
                const selected =
                  (selectedId != null && row.id === selectedId) ||
                  (selectedIds?.has(row.id) ?? false);
                return (
                  <tr
                    key={row.id}
                    aria-selected={onRowClick ? selected : undefined}
                    data-selected={selected || undefined}
                    data-index={index}
                    onDoubleClick={
                      onRowOpen
                        ? () => {
                            onRowOpen(row.original);
                          }
                        : undefined
                    }
                    tabIndex={onRowClick ? 0 : undefined}
                    onClick={onRowClick ? activate(row.original) : undefined}
                    onKeyDown={onRowClick ? onKey(row.original) : undefined}
                    className={cn(
                      rowHoverClass,
                      'h-[40px] border-t border-divider transition-colors duration-[var(--dur-1)] hover:bg-bg-canvas',
                      onRowClick && 'cursor-pointer',
                      selected && 'bg-bg-canvas shadow-[inset_2px_0_0_var(--lime)]',
                    )}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td
                        key={cell.id}
                        className={cn(
                          'px-[12px] text-text-sm text-fg',
                          cell.column.columnDef.meta?.numeric && 'tnum text-right font-mono',
                        )}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {rows.length > 0 && (
        <>
          {hasMore && onLoadMore && (
            <Button
              variant="secondary"
              className="w-full"
              loading={loadingMore}
              onClick={onLoadMore}
            >
              {t('loadMore')}
            </Button>
          )}
          <p className="tnum font-mono text-[11px] text-fg-muted">
            {total !== undefined
              ? t('showing', { count: rows.length, total })
              : hasMore
                ? t('showingMore', { count: rows.length })
                : t('showing', { count: rows.length, total: rows.length })}
          </p>
        </>
      )}
    </div>
  );
}
