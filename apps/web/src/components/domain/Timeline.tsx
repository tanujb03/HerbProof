'use client';

// Timeline (DS §9.10): a 1 px rail 16 px from the left; 8 px nodes coloured by event kind (lime =
// signed/decided, ink = operation, resin = transfer, saffron = investigation/recall, stone = draft/
// amend). Title text-sm 500, actor · org in muted text-xs, a mono stamp on the right, `via COPILOT`
// as a lime-outline micro-badge, and collapsible before/after JSON (collapsed by default).
import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, type ReactNode } from 'react';

import { formatStamp } from '@/lib/format/date';
import { cn } from '@/lib/utils';

export type TimelineKind = 'decided' | 'operation' | 'transfer' | 'investigation' | 'draft';

const NODE: Record<TimelineKind, string> = {
  decided: 'bg-lime border-lime',
  operation: 'bg-fg border-fg',
  transfer: 'bg-resin border-resin',
  investigation: 'bg-saffron border-saffron',
  draft: 'bg-stone border-stone',
};

export interface TimelineEvent {
  id: string;
  kind: TimelineKind;
  title: ReactNode;
  actor?: string | null;
  org?: string | null;
  at: string;
  via?: string | null;
  before?: unknown;
  after?: unknown;
}

export function Timeline({
  events,
  className,
}: {
  events: readonly TimelineEvent[];
  className?: string;
}) {
  return (
    <ol className={cn('relative', className)}>
      <span aria-hidden className="absolute bottom-[8px] left-[16px] top-[8px] w-px bg-border" />
      {events.map((e) => (
        <TimelineItem key={e.id} event={e} />
      ))}
    </ol>
  );
}

function TimelineItem({ event: e }: { event: TimelineEvent }) {
  const t = useTranslations('timeline');
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const hasDiff = e.before !== undefined || e.after !== undefined;
  const meta = [e.actor, e.org].filter(Boolean).join(' · ');

  return (
    <li data-kind={e.kind} className="relative py-[10px] pl-[36px]">
      <span
        aria-hidden
        className={cn(
          'absolute left-[12.5px] top-[16px] size-[8px] rounded-pill border',
          NODE[e.kind],
        )}
      />
      <div className="flex items-start justify-between gap-[12px]">
        <div className="min-w-0">
          <p className="text-text-sm font-medium text-fg">
            {e.title}
            {e.via === 'COPILOT' && (
              <span className="ml-[8px] inline-flex h-[18px] items-center rounded-xs border border-lime px-[4px] align-middle font-mono text-text-2xs text-fg">
                {t('viaCopilot')}
              </span>
            )}
          </p>
          {meta && <p className="text-text-xs text-fg-muted">{meta}</p>}
        </div>
        <time
          dateTime={e.at}
          className="tnum shrink-0 font-mono text-[11px] leading-[20px] text-fg-muted"
        >
          {formatStamp(e.at)}
        </time>
      </div>
      {hasDiff && (
        <>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => {
              setOpen((o) => !o);
            }}
            className="mt-[4px] inline-flex items-center gap-[2px] text-text-xs text-fg-muted hover:text-fg"
          >
            <ChevronRight
              aria-hidden
              className={cn(
                'size-[14px] transition-transform duration-[var(--dur-1)]',
                open && 'rotate-90',
              )}
            />
            {open ? t('hideChanges') : t('showChanges')}
          </button>
          {open && (
            <div id={panelId} className="mt-[6px] grid gap-[8px] sm:grid-cols-2">
              {(['before', 'after'] as const).map((k) => (
                <div key={k} className="min-w-0">
                  <span className="font-mono text-text-2xs uppercase tracking-[0.08em] text-fg-muted">
                    {t(k)}
                  </span>
                  <pre className="mt-[2px] max-h-[240px] overflow-auto rounded-sm border border-border bg-bg-subtle p-[8px] font-mono text-[12px] leading-[18px] text-fg">
                    {e[k] === undefined ? '—' : JSON.stringify(e[k], null, 2)}
                  </pre>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </li>
  );
}
