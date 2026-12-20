// Readout (DS §9.3): mono label on top, mono 500 tabular value below, optional unit and leader.
// Value-change animation (Scramble for codes, NumberRoll for numbers) is wired in P53 when the
// motion primitives exist; until then the value renders statically.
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
  className?: string;
}

export function Readout({
  label,
  value,
  unit,
  size = 'md',
  leader = false,
  className,
}: ReadoutProps) {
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
        {value}
        {unit != null && <span className="ml-[0.25em] text-fg-muted">{unit}</span>}
      </span>
    </div>
  );
}
