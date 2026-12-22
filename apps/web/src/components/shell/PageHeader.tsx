// Page header pattern (screen 00 §5): optional mono kicker, text-xl title, one-line muted description;
// actions on the right (1 primary + 2 secondary; the rest go in a ⋯ menu the page provides). 24 px below.
// MI-18: on each page enter a text kicker scrambles in (MI-01) and a text title focuses in (MI-03, app
// variant, CSS so it runs from the first paint).
import { FocusIn } from '@/components/motion/FocusIn';
import { Scramble } from '@/components/motion/Scramble';
import { cn } from '@/lib/utils';

import type { ReactNode } from 'react';

export function PageHeader({
  kicker,
  title,
  description,
  actions,
  className,
}: {
  kicker?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn('mb-[24px] flex flex-wrap items-end justify-between gap-[16px]', className)}
    >
      <div className="min-w-0">
        {kicker && (
          <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-fg-muted">
            {typeof kicker === 'string' ? <Scramble text={kicker} /> : kicker}
          </p>
        )}
        {typeof title === 'string' ? (
          <FocusIn as="h1" text={title} className="text-text-xl font-semibold text-fg" />
        ) : (
          <h1 className="text-text-xl font-semibold text-fg">{title}</h1>
        )}
        {description && <p className="truncate text-text-sm text-fg-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-[8px]">{actions}</div>}
    </header>
  );
}
