'use client';

// Cold start (screen 31): "Waking the server. Free tier, about a minute. Worth it." + a mono timer
// `WAKING SERVER · 00:23` + an indeterminate bar. Two variants: a slim top banner in the shell and a
// full card on the first data view.
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { cn } from '@/lib/utils';

import { useWaking } from './waking';

export const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

function useElapsed(since: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (since === null) return;
    const id = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      clearInterval(id);
    };
  }, [since]);
  return since === null ? 0 : now - since;
}

export function ColdStart({
  variant = 'card',
  className,
}: {
  variant?: 'card' | 'banner';
  className?: string;
}) {
  const t = useTranslations('states.cold');
  const { since } = useWaking();
  const elapsed = useElapsed(since);
  const timer = t('timer', { time: mmss(elapsed) });

  if (variant === 'banner') {
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn(
          'flex h-[32px] shrink-0 items-center gap-[12px] border-b border-warn-border bg-warn-bg px-[24px] text-text-xs text-warn-fg',
          className,
        )}
      >
        <span className="tnum font-mono text-[11px]">{timer}</span>
        <span className="truncate">{t('title')}</span>
      </div>
    );
  }
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'mx-auto flex max-w-[420px] flex-col items-center gap-[12px] rounded-md border border-border bg-bg-card px-[24px] py-[32px] text-center',
        className,
      )}
    >
      <span className="tnum font-mono text-[11px] uppercase tracking-[0.08em] text-fg-muted">
        {timer}
      </span>
      <p className="text-text-lg font-semibold text-fg">{t('title')}</p>
      <span
        aria-hidden
        className="relative h-[4px] w-full overflow-hidden rounded-pill bg-bg-subtle"
      >
        <span className="cold-bar absolute inset-y-0 left-0 w-1/3 rounded-pill bg-lime" />
      </span>
    </div>
  );
}
