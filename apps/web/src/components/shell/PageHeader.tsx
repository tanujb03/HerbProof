// Page header pattern (shell §5, v1.4):
// - kicker: a 6 px lime-dark dot with a 3 px lime halo + the label in square brackets, mono 11
//   uppercase fg-muted (`[ INVENTORY ]`); a non-string kicker (lot detail's material line) is shown
//   as given, without the dot and brackets;
// - optional specimen thumbnail left of the title (My Work, Lot detail, Trace, Passport);
// - title 24/30 600 (-0.02em), description text-sm fg-muted (one line);
// - optional header readouts (My Work, Trace): up to 3 inline mono readouts before the actions;
// - actions on the right (1 primary + 2 secondary; overflow goes in the page's ⋯ menu);
// - the tick rule 14 px under it, then 24 px to the content.
// MI-18: a string kicker scrambles in (MI-01), a string title focuses in (MI-03, app variant).
import { TickRule } from '@/components/domain/TickRule';
import { FocusIn } from '@/components/motion/FocusIn';
import { Scramble } from '@/components/motion/Scramble';
import { cn } from '@/lib/utils';

import type { ReactNode } from 'react';

export interface HeaderReadout {
  key: string;
  label: string;
  value: ReactNode;
  /** Saffron value (e.g. flagged lots > 0). */
  alert?: boolean;
}

const TITLE = 'text-[24px] leading-[30px] font-semibold tracking-[-0.02em] text-fg';

export function PageHeader({
  kicker,
  title,
  description,
  thumbnail,
  readouts,
  actions,
  stamp,
  className,
}: {
  kicker?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  thumbnail?: ReactNode;
  readouts?: readonly HeaderReadout[];
  actions?: ReactNode;
  /** MI-33: the verdict stamp of a decided record, beside the title. */
  stamp?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mb-[24px]', className)}>
      <header className="flex flex-wrap items-end justify-between gap-x-[24px] gap-y-[12px]">
        <div className="flex min-w-0 items-center gap-[16px]">
          {thumbnail}
          <div className="min-w-0">
            {kicker &&
              (typeof kicker === 'string' ? (
                <p className="mb-[6px] flex items-center gap-[8px] font-mono text-[11px] uppercase tracking-[0.08em] text-fg-muted">
                  <span
                    aria-hidden
                    className="size-[6px] shrink-0 rounded-pill bg-ok-fg ring-[3px] ring-lime/35"
                  />
                  <Scramble text={`[ ${kicker} ]`} />
                </p>
              ) : (
                <div className="mb-[6px]">{kicker}</div>
              ))}
            <div className="flex flex-wrap items-center gap-x-[14px] gap-y-[6px]">
              {typeof title === 'string' ? (
                <FocusIn as="h1" text={title} className={TITLE} />
              ) : (
                <h1 className={TITLE}>{title}</h1>
              )}
              {stamp}
            </div>
            {description && (
              <p className="mt-[2px] truncate text-text-sm text-fg-muted">{description}</p>
            )}
          </div>
        </div>
        {(readouts?.length || actions) && (
          <div className="flex flex-wrap items-end gap-x-[24px] gap-y-[12px]">
            {readouts && readouts.length > 0 && (
              <dl className="flex items-end gap-[24px]">
                {readouts.slice(0, 3).map((r) => (
                  <div key={r.key} className="flex flex-col">
                    <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-fg-muted">
                      {r.label}
                    </dt>
                    <dd
                      className={cn(
                        'tnum font-mono text-[15px] font-medium leading-[20px]',
                        r.alert ? 'text-bad-fg' : 'text-fg',
                      )}
                    >
                      {r.value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {actions && (
              <div className="flex shrink-0 flex-wrap items-center gap-[8px]">{actions}</div>
            )}
          </div>
        )}
      </header>
      <TickRule className="mt-[14px]" />
    </div>
  );
}
