// Notice (screens 17–18): a calm in-page message — warn (returned results, missing CoA) or info
// (what to do next) — with an optional title. Status = colour + icon + text.
import { CircleAlert, Info } from 'lucide-react';

import { cn } from '@/lib/utils';

import type { ReactNode } from 'react';

export function Notice({
  tone,
  title,
  children,
  className,
}: {
  tone: 'warn' | 'info' | 'ok';
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const Icon = tone === 'info' ? Info : CircleAlert;
  return (
    <div
      role="status"
      data-tone={tone}
      className={cn(
        'flex items-start gap-[10px] rounded-md border px-[14px] py-[10px] text-text-sm',
        tone === 'warn' && 'border-warn-border bg-warn-bg text-fg',
        tone === 'info' && 'border-border bg-bg-subtle text-fg',
        tone === 'ok' && 'border-ok-border bg-ok-bg text-fg',
        className,
      )}
    >
      <Icon
        aria-hidden
        className={cn(
          'mt-[2px] size-[16px] shrink-0',
          tone === 'warn' ? 'text-warn-fg' : tone === 'ok' ? 'text-ok-fg' : 'text-fg-muted',
        )}
      />
      <div className="min-w-0">
        {title && <p className="font-medium">{title}</p>}
        {children && (
          <div className={cn(title ? 'mt-[2px] text-fg-muted' : undefined)}>{children}</div>
        )}
      </div>
    </div>
  );
}
