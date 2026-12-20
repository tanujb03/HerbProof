// Readout (DS §9.3): mono label on top, mono 500 tabular value below, optional unit and leader.
// Value changes animate with Scramble (codes, MI-01) or NumberRoll (numbers, MI-02) when `animate`
// is set and the value is text; both fall back to the plain value under reduced motion.
import { NumberRoll } from '@/components/motion/NumberRoll';
import { Scramble } from '@/components/motion/Scramble';
import { cn } from '@/lib/utils';

import type { ReactNode } from 'react';

const SIZE = {
  sm: 'text-[13px] leading-[18px]',
  md: 'text-[16px] leading-[22px]',
  lg: 'text-[28px] leading-[32px]',
  xl: 'text-[36px] leading-[40px]',
} as const;

export interface ReadoutProps {
  label: ReactNode;
  value: ReactNode;
  unit?: ReactNode;
  size?: keyof typeof SIZE;
  /** A 4 px dot with a 1 px line leading to the label (annotation style). */
  leader?: boolean;
  /** 'scramble' for codes, 'roll' for decimal numbers (value must be a string). */
  animate?: 'scramble' | 'roll';
  className?: string;
}

export function Readout({
  label,
  value,
  unit,
  size = 'md',
  leader = false,
  animate,
  className,
}: ReadoutProps) {
  const body =
    typeof value === 'string' && animate === 'roll' ? (
      <NumberRoll value={value} />
    ) : typeof value === 'string' && animate === 'scramble' ? (
      <Scramble text={value} />
    ) : (
      value
    );
  return (
    <div className={cn('flex min-w-0 flex-col gap-[2px]', className)}>
      <span className="flex items-center gap-[6px] font-mono text-text-2xs uppercase tracking-[0.08em] text-fg-muted">
        {leader && (
          <svg
            aria-hidden
            width="24"
            height="8"
            viewBox="0 0 24 8"
            className="shrink-0 text-fg-muted"
          >
            <circle cx="2" cy="4" r="2" fill="currentColor" />
            <line x1="4" y1="4" x2="24" y2="4" stroke="currentColor" strokeWidth="1" />
          </svg>
        )}
        {label}
      </span>
      <span className={cn('tnum font-mono font-medium text-fg', SIZE[size])}>
        {body}
        {unit != null && <span className="ml-[0.25em] text-fg-muted">{unit}</span>}
      </span>
    </div>
  );
}
