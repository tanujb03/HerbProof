import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { EmptyState } from '@/components/states/EmptyState';
import { renderIntl } from '@/test/intl';
import { must } from '@/test/must';

import { DataTable } from './DataTable';

import type { ColumnDef } from '@tanstack/react-table';

type Row = { id: string; code: string; qtyKg: string };
const columns: ColumnDef<Row>[] = [
  { accessorKey: 'code', header: 'Lot' },
  { accessorKey: 'qtyKg', header: 'Qty', meta: { numeric: true } },
];
const data: Row[] = [
  { id: 'a', code: 'PWD-01B', qtyKg: '179.500' },
  { id: 'b', code: 'AGG-01', qtyKg: '12.000' },
];

describe('DataTable', () => {
  it('renders rows, right-aligns numeric cells, and selects on click / Enter', async () => {
    const onRowClick = vi.fn();
    renderIntl(
      <DataTable
        data={data}
        columns={columns}
        getRowId={(r) => r.id}
        caption="Lots"
        onRowClick={onRowClick}
        selectedId="b"
      />,
    );
    expect(screen.getByText('179.500')).toHaveClass('text-right', 'font-mono');
    expect(screen.getByText('AGG-01').closest('tr')).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(screen.getByText('PWD-01B'));
    expect(onRowClick).toHaveBeenLastCalledWith(data[0]);
    must(screen.getByText('AGG-01').closest('tr')).focus();
    await userEvent.keyboard('{Enter}');
    expect(onRowClick).toHaveBeenLastCalledWith(data[1]);
  });

  it('cursor pagination: Load more + "Showing 2 of 2+"', async () => {
    const onLoadMore = vi.fn();
    renderIntl(
      <DataTable
        data={data}
        columns={columns}
        getRowId={(r) => r.id}
        caption="Lots"
        hasMore
        onLoadMore={onLoadMore}
      />,
    );
    expect(screen.getByText('Showing 2 of 2+')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(onLoadMore).toHaveBeenCalledOnce();
  });

  it('empty → the EmptyState inside the table body', () => {
    renderIntl(
      <DataTable
        data={[]}
        columns={columns}
        getRowId={(r) => r.id}
        caption="Lots"
        empty={<EmptyState title="No lots yet." body="Record your first harvest." />}
      />,
    );
    expect(screen.getByText('No lots yet.').closest('tbody')).not.toBeNull();
    expect(screen.queryByText(/Showing/)).toBeNull();
  });

  it('loading → a skeleton shaped like the table', () => {
    renderIntl(
      <DataTable data={[]} columns={columns} getRowId={(r) => r.id} caption="Lots" loading />,
    );
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
  });
});
