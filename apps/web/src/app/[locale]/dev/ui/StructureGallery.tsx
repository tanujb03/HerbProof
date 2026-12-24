'use client';

// Dev-only gallery of the P53 components with fixture data (not product copy).
import { useState } from 'react';

import { DataTable } from '@/components/domain/DataTable';
import { LineageGraph } from '@/components/domain/LineageGraph';
import { Readout } from '@/components/domain/Readout';
import { SpecEvalTable } from '@/components/domain/SpecEvalTable';
import { SpecimenChip } from '@/components/domain/SpecimenChip';
import { StatusBadge } from '@/components/domain/StatusBadge';
import { Timeline } from '@/components/domain/Timeline';
import { FadeUp } from '@/components/motion/FadeUp';
import { EmptyState } from '@/components/states/EmptyState';
import { CardSkeleton, TableSkeleton, TimelineSkeleton } from '@/components/states/Skeletons';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, SectionHeader } from '@/components/ui/card';

import type { LineageTraceDTO } from '@herbproof/shared';
import type { ColumnDef } from '@tanstack/react-table';

const id = (n: number) => `0195a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const lot = (
  n: number,
  code: string,
  level: number,
  extra: Partial<LineageTraceDTO['nodes'][number]> = {},
) => ({
  lotId: id(n),
  code,
  botanicalName: 'Withania somnifera',
  commonName: 'Ashwagandha',
  plantPart: 'ROOT' as const,
  form: level < 0 ? ('FRESH' as const) : ('POWDER' as const),
  holderName: level < 0 ? 'Asha Collectors' : 'Prakriti Botanicals',
  own: true,
  status: 'ACTIVE' as const,
  qtyKg: '120.000',
  alert: 'NONE' as const,
  level,
  relation: level < 0 ? ('UP' as const) : level > 0 ? ('DOWN' as const) : ('FOCUS' as const),
  contributionShare: '50',
  ...extra,
});

const TRACE: LineageTraceDTO = {
  focusLotId: id(4),
  nodes: [
    lot(1, 'COL-01A', -2),
    lot(2, 'COL-01B', -2, { alert: 'UNDER_INVESTIGATION' }),
    lot(3, 'AGG-01', -1, { form: 'FRESH' }),
    lot(4, 'PWD-01B', 0, { alert: 'UNDER_INVESTIGATION', qtyKg: '179.500' }),
    lot(5, 'PWD-01C', 1, { alert: 'RECALLED', status: 'QUARANTINED' }),
    lot(6, 'CAP-01', 1, { own: false, status: null, qtyKg: null, holderName: 'Vaidya Pharma' }),
  ],
  edges: [
    { parentLotId: id(1), childLotId: id(3), qtyKg: '60.000' },
    { parentLotId: id(2), childLotId: id(3), qtyKg: '60.000' },
    { parentLotId: id(3), childLotId: id(4), qtyKg: '120.000' },
    { parentLotId: id(4), childLotId: id(5), qtyKg: '80.000' },
    { parentLotId: id(4), childLotId: id(6), qtyKg: null },
  ],
  truncated: false,
};
const RECALL = [`${id(2)}->${id(3)}`, `${id(3)}->${id(4)}`, `${id(4)}->${id(5)}`];

type Row = { id: string; code: string; status: string; holder: string; qtyKg: string };
const ROWS: Row[] = [
  { id: 'a', code: 'PWD-01B', status: 'ACTIVE', holder: 'Prakriti Botanicals', qtyKg: '179.500' },
  { id: 'b', code: 'AGG-01', status: 'DEPLETED', holder: 'Prakriti Botanicals', qtyKg: '0.000' },
  {
    id: 'c',
    code: 'PWD-01C',
    status: 'QUARANTINED',
    holder: 'Prakriti Botanicals',
    qtyKg: '80.000',
  },
];
const COLUMNS: ColumnDef<Row>[] = [
  {
    accessorKey: 'code',
    header: 'Lot',
    cell: (c) => <SpecimenChip code={c.row.original.code} href={null} />,
  },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: (c) => <StatusBadge kind="lot" value={c.row.original.status} />,
  },
  { accessorKey: 'holder', header: 'Holder' },
  { accessorKey: 'qtyKg', header: 'Qty (kg)', meta: { numeric: true, width: '120px' } },
];

export function StructureGallery({ theme }: { theme: 'light' | 'dark' }) {
  const [selected, setSelected] = useState<string | null>('a');
  const [qty, setQty] = useState('179.500');
  const [code, setCode] = useState('PWD-01B');
  const [replay, setReplay] = useState(0);

  return (
    <div className="flex flex-col gap-[24px]" data-gallery={`structure-${theme}`}>
      <section>
        <p className="k mb-[8px]">SpecEvalTable</p>
        <SpecEvalTable
          pinnedOn="TO-2026-000041"
          evaluation={{
            overall: 'FAIL',
            specVersion: 2,
            rows: [
              {
                code: 'PB',
                name: 'Lead',
                verdict: 'NON_CONFORMING',
                value: '12.4',
                unit: 'ppm',
                limit: '≤ 10.0',
                rule: 'MAX ≤ 10.0 · v2',
                note: null,
              },
              {
                code: 'AS',
                name: 'Arsenic',
                verdict: 'CONFORMING',
                value: '< LOQ',
                unit: 'ppm',
                limit: '≤ 3.0',
                rule: 'LOQ 0.1 ≤ max · v2',
                note: 'Below LOQ',
              },
              {
                code: 'MOIST',
                name: 'Moisture',
                verdict: 'MISSING',
                value: null,
                unit: '%',
                limit: '≤ 12',
                rule: 'MAX ≤ 12 · v2',
                note: null,
              },
              {
                code: 'WITH',
                name: 'Withanolides',
                verdict: 'REPORTED',
                value: '0.42',
                unit: '%',
                limit: null,
                rule: 'REPORT_ONLY · v2',
                note: null,
              },
            ],
          }}
        />
      </section>

      <section>
        <p className="k mb-[8px]">Timeline</p>
        <Timeline
          events={[
            {
              id: '1',
              kind: 'decided',
              title: 'QA review decided',
              actor: 'Meera Kulkarni',
              org: 'Prakriti Botanicals',
              at: '2026-12-14T05:12:00Z',
              via: 'COPILOT',
              before: { status: 'OPEN' },
              after: { status: 'DECIDED', accept: '170.000' },
            },
            {
              id: '2',
              kind: 'investigation',
              title: 'Investigation raised',
              actor: 'Meera Kulkarni',
              org: 'Prakriti Botanicals',
              at: '2026-12-13T09:30:00Z',
            },
            {
              id: '3',
              kind: 'operation',
              title: 'Milled to powder',
              actor: 'Ravi',
              org: 'Prakriti Botanicals',
              at: '2026-12-12T07:05:00Z',
            },
            {
              id: '4',
              kind: 'transfer',
              title: 'Received from Asha Collectors',
              org: 'Prakriti Botanicals',
              at: '2026-12-11T04:40:00Z',
            },
            {
              id: '5',
              kind: 'draft',
              title: 'Draft created',
              actor: 'Asha',
              org: 'Asha Collectors',
              at: '2026-12-10T03:00:00Z',
            },
          ]}
        />
      </section>

      <section>
        <p className="k mb-[8px]">LineageGraph (recall path animated)</p>
        <LineageGraph trace={TRACE} recallPath={RECALL} />
      </section>

      <section>
        <p className="k mb-[8px]">DataTable</p>
        <DataTable
          data={ROWS}
          columns={COLUMNS}
          getRowId={(r) => r.id}
          caption="Lots"
          onRowClick={(r) => {
            setSelected(r.id);
          }}
          selectedId={selected}
          hasMore
          onLoadMore={() => undefined}
        />
      </section>

      <section className="grid gap-[16px] sm:grid-cols-2">
        <p className="k sm:col-span-2">Card · EmptyState</p>
        <Card>
          <SectionHeader kicker="Custody" title="Where this lot has been" />
          <CardHeader
            title="PWD-01B"
            aside={<Readout label="Held" value="179.500" unit="kg" size="sm" />}
          />
          <p className="text-text-sm text-fg-muted">Card body.</p>
        </Card>
        <Card>
          <EmptyState
            sketch="ashwagandha-plant"
            title="No lots yet."
            body="Record your first harvest."
            action={<Button variant="primary">Record harvest</Button>}
          />
        </Card>
      </section>

      <section className="grid gap-[16px]">
        <p className="k">Skeletons</p>
        <TableSkeleton rows={3} />
        <div className="grid gap-[16px] sm:grid-cols-2">
          <TimelineSkeleton events={3} />
          <CardSkeleton />
        </div>
      </section>

      <section className="flex flex-col gap-[12px]">
        <p className="k">Motion: Scramble · NumberRoll · FadeUp</p>
        <div className="flex flex-wrap items-end gap-[24px]">
          <Readout label="Code" value={code} animate="scramble" size="lg" />
          <Readout label="Held" value={qty} unit="kg" animate="roll" size="lg" />
        </div>
        <div className="flex flex-wrap gap-[8px]">
          <Button
            variant="secondary"
            onClick={() => {
              setCode((c) => (c === 'PWD-01B' ? 'LOT-2026-000123' : 'PWD-01B'));
            }}
          >
            Change code
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setQty((q) => (q === '179.500' ? '12.250' : '179.500'));
            }}
          >
            Change qty
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setReplay((r) => r + 1);
            }}
          >
            Replay fade-up
          </Button>
        </div>
        <div key={replay} className="grid gap-[8px] sm:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <FadeUp
              key={i}
              index={i}
              className="rounded-sm border border-border bg-bg-card p-[12px] font-mono text-text-xs"
            >
              group {i + 1}
            </FadeUp>
          ))}
        </div>
      </section>
    </div>
  );
}
