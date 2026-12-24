'use client';

// The label preview card (screen 08, reused by Operations 10–12 from 1280 px): what the new lot's
// label will say before it exists — a resin swatch with DRAFT and "Code assigned on submit", the
// material name, its botanical line (italic) with part and form, the quantity (NumberRoll), a meta
// line and evidence badges. Quantities are integer grams in, kg with 3 decimals out.
import { useTranslations } from 'next-intl';

import { NumberRoll } from '@/components/motion/NumberRoll';
import { Card } from '@/components/ui/card';
import { formatKg } from '@/lib/format/qty';

import type { ReactNode } from 'react';

export function LabelPreview({
  name,
  detail,
  grams,
  meta,
  badges,
  children,
  className,
}: {
  /** Material common name (or "—"). */
  name: ReactNode;
  /** Botanical name (italic) · part · form. */
  detail?: ReactNode;
  /** Quantity in integer grams; null = nothing entered yet. */
  grams: bigint | string | null;
  meta?: ReactNode;
  badges?: ReactNode;
  /** Extra rows under the quantity (e.g. split outputs). */
  children?: ReactNode;
  className?: string;
}) {
  const t = useTranslations('lots.create');
  return (
    <Card aria-label={t('preview.label')} className={className}>
      <p className="mb-[12px] font-mono text-[11px] uppercase tracking-[0.08em] text-fg-muted">
        {t('preview.label')}
      </p>
      <div className="flex items-center gap-[10px]">
        <span
          aria-hidden
          className="size-[28px] shrink-0 rounded-sm bg-[image:var(--resin-highlight),var(--resin-gradient)]"
        />
        <div>
          <p className="font-mono text-[18px] font-medium text-fg">DRAFT</p>
          <p className="text-text-xs text-fg-muted">{t('preview.codePending')}</p>
        </div>
      </div>
      <dl className="mt-[16px] flex flex-col gap-[10px]">
        <div>
          <dt className="sr-only">{t('fields.material')}</dt>
          <dd className="text-text-md font-medium text-fg">{name}</dd>
          {detail && <dd className="text-text-xs text-fg-muted">{detail}</dd>}
        </div>
        <div>
          <dt className="sr-only">{t('fields.quantity')}</dt>
          <dd className="tnum font-mono text-text-num-lg text-fg">
            {grams !== null ? (
              <NumberRoll value={formatKg(grams.toString()).replace(' kg', '')} />
            ) : (
              '0.000'
            )}
            <span className="ml-[4px] text-text-sm text-fg-muted">kg</span>
          </dd>
        </div>
        {children}
        {meta && (
          <div className="flex flex-wrap gap-x-[16px] gap-y-[4px] text-text-sm text-fg">{meta}</div>
        )}
        {badges && <div className="flex flex-wrap gap-[6px]">{badges}</div>}
      </dl>
    </Card>
  );
}
