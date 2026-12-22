'use client';

// DispositionAllocator (DS §9.8): ACCEPT / QUARANTINE / REJECT rows (dot, label, QtyInput, share bar);
// footer UNDER REVIEW and REMAINING (lime at 0, resin above, saffron below). The decide button stays
// disabled until remaining is exactly 0 g and the reason has at least 10 characters.
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { NumberRoll } from '@/components/motion/NumberRoll';
import { useReadyPulse } from '@/components/motion/ReadyPulse';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

import { kgText } from './qty';
import { QtyInput } from './QtyInput';

export interface Disposition {
  accept: bigint;
  quarantine: bigint;
  reject: bigint;
}

export const REASON_MIN = 10;

export function remainingG(underReviewG: bigint, v: Disposition): bigint {
  return underReviewG - (v.accept + v.quarantine + v.reject);
}

export function isDispositionValid(underReviewG: bigint, v: Disposition, reason: string): boolean {
  return remainingG(underReviewG, v) === 0n && reason.trim().length >= REASON_MIN;
}

const ROWS = [
  { key: 'accept', label: 'ACCEPT', dot: 'bg-lime' },
  { key: 'quarantine', label: 'QUARANTINE', dot: 'bg-resin' },
  { key: 'reject', label: 'REJECT', dot: 'bg-saffron' },
] as const;

export interface DispositionAllocatorProps {
  underReviewG: bigint;
  value: Disposition;
  onChange: (value: Disposition) => void;
  reason: string;
  onReasonChange: (reason: string) => void;
  onDecide?: () => void;
  deciding?: boolean;
  className?: string;
}

const initialText = (g: bigint) => (g === 0n ? '' : kgText(g));

export function DispositionAllocator({
  underReviewG,
  value,
  onChange,
  reason,
  onReasonChange,
  onDecide,
  deciding = false,
  className,
}: DispositionAllocatorProps) {
  const t = useTranslations('disposition');
  const id = useId();
  const [texts, setTexts] = useState(() => ({
    accept: initialText(value.accept),
    quarantine: initialText(value.quarantine),
    reject: initialText(value.reject),
  }));
  const remaining = remainingG(underReviewG, value);
  const valid = isDispositionValid(underReviewG, value, reason);
  // MI-13: REMAINING rolls; when Decide un-dims (0 g left + a reason) it gets one lime ring pulse.
  const pulse = useReadyPulse(valid);
  const share = (g: bigint) =>
    underReviewG > 0n ? Math.min(100, Number((g * 1000n) / underReviewG) / 10) : 0;

  return (
    <div className={cn('flex flex-col gap-[12px]', className)}>
      {ROWS.map((row) => (
        <div
          key={row.key}
          className="grid grid-cols-[140px_1fr] items-start gap-x-[12px] gap-y-[4px] sm:grid-cols-[140px_1fr_120px]"
        >
          <Label htmlFor={`${id}-${row.key}`} className="flex h-[36px] items-center gap-[8px]">
            <span aria-hidden className={cn('size-[8px] rounded-pill', row.dot)} />
            {t(row.label)}
          </Label>
          <QtyInput
            id={`${id}-${row.key}`}
            value={texts[row.key]}
            unitSwitch={false}
            hideHelper
            onChange={(text, grams) => {
              setTexts((s) => ({ ...s, [row.key]: text }));
              onChange({ ...value, [row.key]: grams ?? 0n });
            }}
          />
          <div
            aria-hidden
            className="col-start-2 h-[4px] overflow-hidden rounded-pill bg-bg-subtle sm:col-start-3 sm:mt-[16px]"
          >
            <div className={cn('h-full', row.dot)} style={{ width: `${share(value[row.key])}%` }} />
          </div>
        </div>
      ))}

      <div className="flex flex-wrap items-center justify-between gap-[12px] border-t border-divider pt-[12px] font-mono text-text-xs">
        <span className="tnum text-fg-muted">
          {t('underReview')} <span className="font-medium text-fg">{kgText(underReviewG)} kg</span>
        </span>
        <span aria-live="polite" className="tnum text-fg-muted">
          {t('remaining')}{' '}
          <span
            data-testid="remaining"
            className={cn(
              'font-medium',
              remaining === 0n ? 'text-ok-fg' : remaining > 0n ? 'text-warn-fg' : 'text-bad-fg',
            )}
          >
            <NumberRoll value={kgText(remaining)} /> kg
          </span>
        </span>
      </div>

      <div>
        <Label htmlFor={`${id}-reason`} required>
          {t('reason')}
        </Label>
        <Textarea
          id={`${id}-reason`}
          value={reason}
          aria-describedby={`${id}-reason-hint`}
          onChange={(e) => {
            onReasonChange(e.target.value);
          }}
        />
        <span id={`${id}-reason-hint`} className="mt-[4px] block text-text-xs text-fg-muted">
          {t('reasonHint')}
        </span>
      </div>

      {onDecide && (
        <div className="flex justify-end">
          <Button
            variant="primary"
            disabled={!valid}
            loading={deciding}
            onClick={onDecide}
            className={pulse}
          >
            {t('decide')}
          </Button>
        </div>
      )}
    </div>
  );
}
