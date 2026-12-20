'use client';

// Dev-only gallery of the P52 domain components (Readout, SpecimenChip, StatusBadge, EvidenceBadge,
// QtyInput, MassBalanceBar, DispositionAllocator). Fixture values, not product copy.
import { useState } from 'react';

import { DispositionAllocator, type Disposition } from '@/components/domain/DispositionAllocator';
import { EvidenceBadge } from '@/components/domain/EvidenceBadge';
import { MassBalanceBar, type BalanceLine } from '@/components/domain/MassBalanceBar';
import { QtyInput } from '@/components/domain/QtyInput';
import { Readout } from '@/components/domain/Readout';
import { SpecimenChip } from '@/components/domain/SpecimenChip';
import { StatusBadge } from '@/components/domain/StatusBadge';

const IN = 180_000n;

export function DomainGallery({ theme }: { theme: 'light' | 'dark' }) {
  const [out, setOut] = useState('170');
  const [outG, setOutG] = useState<bigint | null>(170_000n);
  const lines: BalanceLine[] = [
    { g: outG ?? 0n, kind: 'output' },
    { g: 6_000n, kind: 'loss', category: 'MOISTURE' },
    { g: 1_500n, kind: 'loss', category: 'DUST' },
    { g: 500n, kind: 'sample' },
  ];
  const [disp, setDisp] = useState<Disposition>({ accept: 0n, quarantine: 0n, reject: 0n });
  const [reason, setReason] = useState('');

  return (
    <div className="flex flex-col gap-[24px]" data-gallery={`domain-${theme}`}>
      <section className="flex flex-wrap items-end gap-[24px]">
        <p className="k w-full">Readout</p>
        <Readout label="Lot" value="PWD-01B" size="sm" />
        <Readout label="Quantity" value="179.500" unit="kg" size="md" />
        <Readout label="Yield" value="94.2" unit="%" size="lg" leader />
        <Readout label="Held" value="1,240" unit="kg" size="xl" />
      </section>

      <section className="flex flex-wrap items-center gap-[8px]">
        <p className="k w-full">SpecimenChip</p>
        <SpecimenChip code="LOT-2026-000123" href={null} />
        <SpecimenChip code="PWD-01B" alert="UNDER_INVESTIGATION" href={null} />
        <SpecimenChip code="AGG-01" alert="RECALLED" href={null} />
      </section>

      <section className="flex flex-wrap items-center gap-[8px]">
        <p className="k w-full">StatusBadge</p>
        <StatusBadge kind="lot" value="ACTIVE" />
        <StatusBadge kind="verdict" value="NON_CONFORMING" />
        <StatusBadge kind="alert" value="UNDER_INVESTIGATION" />
        <StatusBadge kind="lot" value="IN_TRANSIT" />
        <StatusBadge kind="lot" value="QUARANTINED" />
        <StatusBadge kind="verdict" value="INCONCLUSIVE" />
        <StatusBadge kind="order" value="IN_PROGRESS" />
        <StatusBadge kind="lot" value="DEPLETED" />
        <StatusBadge kind="verdict" value="REPORTED" />
        <StatusBadge kind="alert" value="RECALLED" />
      </section>

      <section className="flex flex-wrap items-center gap-[8px]">
        <p className="k w-full">EvidenceBadge</p>
        <EvidenceBadge kind="DECLARED" />
        <EvidenceBadge kind="LAB_SIGNED" />
        <EvidenceBadge kind="QA_DECIDED" />
        <EvidenceBadge kind="SYNTHETIC" />
      </section>

      <section className="flex flex-col gap-[8px]">
        <p className="k">QtyInput · MassBalanceBar (type an output)</p>
        <QtyInput
          aria-label="output kg"
          value={out}
          onChange={(t, g) => {
            setOut(t);
            setOutG(g);
          }}
          className="max-w-[280px]"
        />
        <MassBalanceBar inG={IN} outputs={lines} />
      </section>

      <section className="flex flex-col gap-[8px]">
        <p className="k">DispositionAllocator</p>
        <DispositionAllocator
          underReviewG={179_500n}
          value={disp}
          onChange={setDisp}
          reason={reason}
          onReasonChange={setReason}
          onDecide={() => undefined}
        />
      </section>
    </div>
  );
}
