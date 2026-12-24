'use client';

// MassBalanceBar (DS §9.7): IN readout · stacked bar (outputs ink, losses resin hatched per category,
// samples stone; dashed remainder when under, saffron overflow when over) · OUT + LOSS readout ·
// status pill. Judged by `checkBalance` from @herbproof/shared, the same function as the server (R2).
// MI-12: segments resize by clip-path (240 ms, hatches never stretch); becoming BALANCED flips the pill
// in, sweeps a lime sheen across the bar once and plays a soft tick if sound is on.
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';

import { SettleFlip, SettleSheen, balanceSegmentClip, useSettle } from '@/components/motion/Settle';
import { cn } from '@/lib/utils';
import { checkBalance } from '@herbproof/shared';

import { kgText } from './qty';
import { Readout } from './Readout';
import { familyClasses } from './status';

export interface BalanceLine {
  g: bigint;
  kind: 'output' | 'loss' | 'sample';
  category?: string;
}

export type BalanceStatus =
  | { state: 'BALANCED'; diffG: 0n }
  | { state: 'UNDER'; diffG: bigint }
  | { state: 'OVER'; diffG: bigint };

export interface MassBalanceBarProps {
  inG: bigint;
  outputs: readonly BalanceLine[];
  /** Called with the exact (not debounced) status, so forms can gate submit. */
  onStatusChange?: (status: BalanceStatus) => void;
  className?: string;
}

export function balanceStatus(inG: bigint, lines: readonly BalanceLine[]): BalanceStatus {
  const r = checkBalance({
    inputs: [inG],
    outputs: lines.filter((l) => l.kind === 'output').map((l) => l.g),
    losses: lines.filter((l) => l.kind === 'loss').map((l) => l.g),
    samples: lines.filter((l) => l.kind === 'sample').map((l) => l.g),
  });
  if (r.ok) return { state: 'BALANCED', diffG: 0n };
  return r.diffG > 0n ? { state: 'UNDER', diffG: r.diffG } : { state: 'OVER', diffG: -r.diffG };
}

const LOSS_HATCH = ['loss-hatch-a', 'loss-hatch-b', 'loss-hatch-c', 'loss-hatch-d'] as const;

/** Snapshot of `value` that follows it 100 ms after the last change of `signature`. */
function useDebouncedSnapshot<T>(value: T, signature: string, ms: number): T {
  const [snap, setSnap] = useState(value);
  useEffect(() => {
    // `value` is the snapshot for this `signature`; a new object with the same signature is no change.
    const id = setTimeout(() => {
      setSnap(value);
    }, ms);
    return () => {
      clearTimeout(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, ms]);
  return snap;
}

const pct = (g: bigint, total: bigint) => (total > 0n ? Number((g * 100000n) / total) / 1000 : 0);

export function MassBalanceBar({ inG, outputs, onStatusChange, className }: MassBalanceBarProps) {
  const t = useTranslations('massBalance');
  const exact = useMemo(() => balanceStatus(inG, outputs), [inG, outputs]);
  const key = `${exact.state}:${exact.diffG.toString()}`;

  useEffect(() => {
    onStatusChange?.(exact);
    // `key` captures the status value; the callback identity is not a reason to re-announce.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Visuals and the live announcement follow typing with a 100 ms debounce.
  const signature = `${inG.toString()}|${outputs.map((l) => `${l.kind}:${l.category ?? ''}:${l.g.toString()}`).join(',')}`;
  const shown = useDebouncedSnapshot({ inG, outputs, status: exact }, signature, 100);
  const outLoss = shown.outputs.reduce((a, l) => a + l.g, 0n);
  const total = shown.inG > outLoss ? shown.inG : outLoss;
  const categories = [
    ...new Set(shown.outputs.filter((l) => l.kind === 'loss').map((l) => l.category ?? '')),
  ];

  const s = shown.status;
  const settle = useSettle(s.state === 'BALANCED');
  // Cumulative [start, end] of each segment, in % of the bar.
  const spans = shown.outputs.reduce<{ start: number; end: number }[]>((out, l) => {
    const start = out.at(-1)?.end ?? 0;
    return [...out, { start, end: start + pct(l.g, total) }];
  }, []);
  const pill =
    s.state === 'BALANCED'
      ? { cls: familyClasses.ok, text: t('balanced') }
      : s.state === 'UNDER'
        ? { cls: familyClasses.warn, text: t('under', { kg: kgText(s.diffG) }) }
        : { cls: familyClasses.bad, text: t('over', { kg: kgText(s.diffG) }) };

  return (
    <div
      role="group"
      aria-label={t('label')}
      data-state={s.state}
      className={cn(
        // Phones: IN · OUT · pill on one row, the bar on its own row underneath (nothing overflows).
        'flex min-h-[56px] w-full flex-wrap items-center gap-x-[16px] gap-y-[10px] rounded-md border border-border bg-bg-card px-[16px] py-[12px] sm:flex-nowrap',
        className,
      )}
    >
      <Readout
        size="sm"
        label={t('in')}
        value={kgText(shown.inG)}
        unit="kg"
        animate="roll"
        className="shrink-0"
      />
      <div
        className="relative order-last h-[8px] min-w-[80px] flex-1 basis-full overflow-hidden rounded-pill bg-bg-subtle sm:order-none sm:basis-auto"
        aria-hidden
      >
        {shown.outputs.map((l, i) => (
          <span
            key={i}
            data-kind={l.kind}
            style={{
              clipPath: balanceSegmentClip(spans[i]?.start ?? 0, spans[i]?.end ?? 0),
            }}
            className={cn(
              'balance-segment absolute inset-0',
              l.kind === 'output' && 'bg-fg',
              l.kind === 'sample' && 'bg-stone',
              l.kind === 'loss' && [
                'bg-resin',
                LOSS_HATCH[categories.indexOf(l.category ?? '') % LOSS_HATCH.length],
              ],
            )}
          />
        ))}
        {s.state === 'UNDER' && (
          <span
            data-kind="remaining"
            style={{ left: `${pct(outLoss, total)}%`, width: `${pct(s.diffG, total)}%` }}
            className="absolute inset-y-0 rounded-pill border border-dashed border-fg-muted"
          />
        )}
        {s.state === 'OVER' && (
          <span
            data-kind="over"
            style={{ left: `${pct(shown.inG, total)}%` }}
            className="absolute inset-y-0 right-0 bg-saffron"
          />
        )}
        <SettleSheen play={settle} />
      </div>
      <Readout
        size="sm"
        label={t('outLoss')}
        value={kgText(outLoss)}
        unit="kg"
        animate="roll"
        className="ml-auto shrink-0 text-right sm:ml-0"
      />
      <span
        aria-live="polite"
        data-testid="balance-status"
        className={cn(
          'inline-flex h-[22px] shrink-0 items-center whitespace-nowrap rounded-sm border px-[8px] font-mono text-text-2xs font-medium',
          pill.cls,
        )}
      >
        <SettleFlip play={settle}>{pill.text}</SettleFlip>
      </span>
    </div>
  );
}
