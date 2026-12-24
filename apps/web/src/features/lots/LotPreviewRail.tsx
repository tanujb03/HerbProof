'use client';

// Lots list preview rail (screen 07 §3b, ≥ 1280 px): the selected row's thumbnail + code + status,
// a provenance line, five key/value rows, the last 3 timeline events and "Open lot →". The content
// cross-fades when the selection changes (MI-09 PreviewCrossfade); the rail itself stays still.
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { SpecimenThumb } from '@/components/domain/SpecimenThumb';
import { StatusBadge } from '@/components/domain/StatusBadge';
import { PreviewCrossfade } from '@/components/motion/RowHover';
import { SkeletonBlock } from '@/components/states/Skeletons';
import { Button } from '@/components/ui/button';
import { useApiQuery } from '@/lib/api/hooks';
import { formatAge, formatStamp } from '@/lib/format/date';
import { formatKg } from '@/lib/format/qty';
import { Link } from '@/lib/i18n/navigation';

import type { LotView } from '@herbproof/shared';

/** Copilot bar clearance below the rail: bottom 20 + bar 56 + gap 12 (shell §5). */
const COPILOT_CLEARANCE = 88;

export function LotPreviewRail({
  top,
  lot,
  href,
  holder,
  origin,
}: {
  /** px from the viewport top where the rail sticks (under the filter bar). */
  top: number;
  lot: LotView | null;
  href: string | null;
  holder: string;
  origin: string;
}) {
  const t = useTranslations('lots');
  const tForm = useTranslations('lots.form');
  const tStatus = useTranslations('status.lot');
  const tEvent = useTranslations('lots.detail.events');
  // Before the page scrolls the rail sits lower than its sticky offset (under the summary strip):
  // size it from where it actually is, so its bottom never passes the Copilot bar.
  const railRef = useRef<HTMLElement>(null);
  const [maxHeight, setMaxHeight] = useState<number | undefined>(undefined);
  useEffect(() => {
    let frame = 0;
    const fit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const el = railRef.current;
        if (!el) return;
        const from = Math.max(el.getBoundingClientRect().top, top);
        // Also never taller than what is left of its column: a sticky box taller than the room
        // left in its container gets pushed up under the filter bar near the end of the page.
        const columnBottom = el.parentElement?.getBoundingClientRect().bottom ?? Infinity;
        const room = Math.min(window.innerHeight - from - COPILOT_CLEARANCE, columnBottom - from);
        setMaxHeight(Math.max(160, room));
      });
    };
    fit();
    window.addEventListener('scroll', fit, { passive: true });
    window.addEventListener('resize', fit);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', fit);
      window.removeEventListener('resize', fit);
    };
  }, [top]);
  const history = useApiQuery(
    'lot.history',
    { lotId: lot?.id ?? '', limit: 3 },
    { enabled: lot !== null && lot.status !== 'DRAFT' },
  );

  if (!lot) return null;
  const name = lot.material.commonNames[0] ?? lot.material.botanicalName;
  const rows: [string, string][] = [
    [t('list.rail.quantity'), formatKg(lot.qtyG)],
    [t('list.rail.form'), tForm(lot.form)],
    [t('list.rail.origin'), origin],
    [t('list.rail.holder'), holder],
    [t('list.rail.updated'), formatStamp(lot.updatedAt)],
  ];

  return (
    <aside
      aria-label={t('list.rail.label')}
      ref={railRef}
      // Sticky between the filter bar and the Copilot bar; its content scrolls inside if taller.
      style={{ top, maxHeight }}
      className="sticky flex flex-col overflow-y-auto overscroll-contain rounded-md border border-border bg-bg-card p-[16px]"
    >
      <PreviewCrossfade id={lot.id} className="flex flex-col gap-[14px]">
        <div className="flex items-center gap-[12px]">
          <SpecimenThumb
            size="sm"
            flagged={lot.alert === 'UNDER_INVESTIGATION'}
            recalled={lot.alert === 'RECALLED'}
          />
          <div className="min-w-0">
            <p className="truncate font-mono text-[20px] font-medium leading-[24px] text-fg">
              {lot.code ?? tStatus('DRAFT')}
            </p>
            <StatusBadge kind="lot" value={lot.status} className="mt-[4px]" />
          </div>
        </div>
        <p className="text-text-sm text-fg">
          <span className="font-medium">{name}</span>{' '}
          <i className="text-fg-muted">{lot.material.botanicalName}</i>
          <span className="text-fg-muted"> · {holder}</span>
        </p>
        <dl className="flex flex-col divide-y divide-divider border-y border-divider">
          {rows.map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between gap-[12px] py-[6px]">
              <dt className="font-mono text-[10px] tracking-[0.08em] text-fg-muted">{k}</dt>
              <dd className="tnum truncate text-right font-mono text-[12px] text-fg">{v}</dd>
            </div>
          ))}
        </dl>
        <div>
          <p className="mb-[6px] text-text-xs font-medium text-fg-muted">{t('list.rail.events')}</p>
          {history.isPending && lot.status !== 'DRAFT' ? (
            <SkeletonBlock className="h-[48px] w-full" />
          ) : (
            <ol className="flex flex-col gap-[4px]">
              {(history.data?.items ?? []).map((e) => {
                const key = e.command.replace(/\./g, '_') as 'lot_submit';
                return (
                  <li
                    key={e.id}
                    className="flex items-baseline justify-between gap-[8px] text-text-xs"
                  >
                    <span className="truncate text-fg">
                      {tEvent.has(key) ? tEvent(key) : e.command}
                    </span>
                    <span
                      title={formatStamp(e.at)}
                      className="shrink-0 font-mono text-[11px] text-fg-muted"
                    >
                      {formatAge(e.at)}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
        {href && (
          <Button asChild variant="secondary" className="w-full">
            <Link href={href}>{t('list.rail.open')}</Link>
          </Button>
        )}
        <p className="text-center font-mono text-[10px] text-fg-muted">{t('list.rail.keys')}</p>
      </PreviewCrossfade>
    </aside>
  );
}
