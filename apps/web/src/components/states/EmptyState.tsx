// EmptyState (DS §9.19): centred, max-w 360; a 96 px herbarium sketch, a text-lg title, a text-sm
// muted body and one primary action. Copy comes from the caller and is always actionable.
import { cn } from '@/lib/utils';

import type { ReactNode } from 'react';

export type Sketch = 'empty-root' | 'empty-leaf' | 'ashwagandha-plant';

export interface EmptyStateProps {
  sketch?: Sketch;
  title: ReactNode;
  body?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  sketch = 'empty-leaf',
  title,
  body,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'mx-auto flex max-w-[360px] flex-col items-center gap-[8px] px-[16px] py-[32px] text-center',
        className,
      )}
    >
      {/* The sketch file draws in currentColor; a CSS mask lets it take the muted token colour. */}
      <span
        aria-hidden
        data-sketch={sketch}
        className="mb-[8px] block size-[96px] bg-fg-muted [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain]"
        style={{ maskImage: `url(/sketches/${sketch}.svg)` }}
      />
      <h3 className="text-text-lg font-semibold text-fg">{title}</h3>
      {body && <p className="text-text-sm text-fg-muted">{body}</p>}
      {action && <div className="mt-[8px]">{action}</div>}
    </div>
  );
}
