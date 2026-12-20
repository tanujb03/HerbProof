// Card and section header (DS §9.14): bg-card, hairline border, radius 6, shadow-1 (light only;
// dark uses the border), padding 20 (16 on mobile). Section header = mono kicker over a text-lg title.
import { cn } from '@/lib/utils';

import type { ComponentProps, ReactNode } from 'react';

export function Card({ className, ...props }: ComponentProps<'section'>) {
  return (
    <section
      data-slot="card"
      className={cn(
        'rounded-md border border-border bg-bg-card p-[16px] shadow-1 sm:p-[20px]',
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({
  title,
  aside,
  className,
}: {
  title: ReactNode;
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('mb-[12px] flex items-start justify-between gap-[12px]', className)}>
      <h3 className="text-text-lg font-semibold text-fg">{title}</h3>
      {aside}
    </header>
  );
}

export function SectionHeader({
  kicker,
  title,
  aside,
  className,
}: {
  kicker: ReactNode;
  title: ReactNode;
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('mb-[12px] flex items-end justify-between gap-[12px]', className)}>
      <div className="flex flex-col gap-[2px]">
        <span className="font-mono text-text-2xs uppercase tracking-[0.08em] text-fg-muted">
          {kicker}
        </span>
        <h2 className="text-text-lg font-semibold text-fg">{title}</h2>
      </div>
      {aside}
    </header>
  );
}
