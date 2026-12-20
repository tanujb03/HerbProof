'use client';

// QtyInput (P52): kg text in, integer grams out. Unit switch kg / q (quintal = 100 kg); helper line
// "= 1,20,000 g" (en-IN grouping); invalid → aria-invalid + a message from messages (qty.*).
import { useTranslations } from 'next-intl';
import { useId, useState, type ComponentProps } from 'react';

import { fieldClasses } from '@/components/ui/input';
import { FieldMessage } from '@/components/ui/label';
import { cn } from '@/lib/utils';

import { MAX_DECIMALS, formatGramsIN, kgText, parseQty, type QtyUnit } from './qty';

export interface QtyInputProps extends Omit<
  ComponentProps<'input'>,
  'value' | 'onChange' | 'defaultValue' | 'type'
> {
  /** The quantity as kg text ("120.5"). */
  value: string;
  onChange: (kgText: string, grams: bigint | null) => void;
  /** Show the kg / q switch (default true). */
  unitSwitch?: boolean;
  /** Hide the "= … g" helper line. */
  hideHelper?: boolean;
}

export function QtyInput({
  value,
  onChange,
  unitSwitch = true,
  hideHelper = false,
  id,
  className,
  ...rest
}: QtyInputProps) {
  const t = useTranslations('qty');
  const autoId = useId();
  const inputId = id ?? autoId;
  const msgId = `${inputId}-msg`;
  const [unit, setUnit] = useState<QtyUnit>('kg');
  const [text, setText] = useState(value);

  // Follow the controlled kg value while the user is in kg (e.g. a form reset): adjust state during
  // render when the prop changes (React's documented pattern; no effect round-trip).
  const [prevValue, setPrevValue] = useState(value);
  if (value !== prevValue) {
    setPrevValue(value);
    if (unit === 'kg') setText(value);
  }

  const { grams, error } = parseQty(text, unit);

  const emit = (next: string, u: QtyUnit) => {
    const r = parseQty(next, u);
    onChange(u === 'kg' || r.grams === null ? next : kgText(r.grams), r.grams);
  };

  const switchUnit = (u: QtyUnit) => {
    if (u === unit) return;
    // Convert what's typed when it's valid; otherwise keep the text as is.
    if (grams !== null) {
      const next = u === 'kg' ? kgText(grams).replace(/\.?0+$/, '') : quintalText(grams);
      setText(next);
    }
    setUnit(u);
  };

  return (
    <div className={cn('flex flex-col', className)}>
      <div className="flex items-stretch gap-[6px]">
        <input
          {...rest}
          id={inputId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={text}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || !hideHelper ? msgId : undefined}
          onChange={(e) => {
            setText(e.target.value);
            emit(e.target.value, unit);
          }}
          className={cn(
            fieldClasses,
            'tnum h-[36px] min-w-0 flex-1 text-right font-mono pointer-coarse:h-[44px]',
          )}
        />
        {unitSwitch && (
          <div
            role="group"
            aria-label={t('unitSwitch')}
            className="flex shrink-0 rounded-sm border border-border p-[2px]"
          >
            {(['kg', 'q'] as const).map((u) => (
              <button
                key={u}
                type="button"
                aria-pressed={unit === u}
                onClick={() => {
                  switchUnit(u);
                }}
                className={cn(
                  'min-w-[32px] rounded-xs px-[6px] font-mono text-text-xs text-fg-muted pointer-coarse:min-h-[40px]',
                  unit === u && 'bg-bg-subtle text-fg',
                )}
              >
                {t(`unit.${u}`)}
              </button>
            ))}
          </div>
        )}
      </div>
      {error ? (
        <FieldMessage error id={msgId}>
          {error === 'tooManyDecimals'
            ? t('tooManyDecimals', { max: MAX_DECIMALS[unit], unit: t(`unit.${unit}`) })
            : t(error)}
        </FieldMessage>
      ) : (
        !hideHelper && (
          <span
            id={msgId}
            className="tnum mt-[4px] min-h-[16px] font-mono text-text-2xs text-fg-muted"
          >
            {grams !== null ? t('helper', { grams: formatGramsIN(grams) }) : ' '}
          </span>
        )
      )}
    </div>
  );
}

/** grams → quintal text without trailing zeros (1 q = 100 000 g). */
function quintalText(g: bigint): string {
  const whole = g / 100000n;
  const frac = (g % 100000n).toString().padStart(5, '0').replace(/0+$/, '');
  return frac ? `${whole.toString()}.${frac}` : whole.toString();
}
