// Alert banner (screens 06, 09): full-width card for an open investigation (inv tokens: saffron
// light fill, dashed saffron border, MI-22 pulse dot) or a recall (solid saffron fill, ink text).
// The message is passed in already composed; `action` is a link on the right.
import { Pulse } from '@/components/motion/Pulse';
import { cn } from '@/lib/utils';

import type { ReactNode } from 'react';

export interface AlertBannerProps {
  variant: 'investigation' | 'recalled';
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function AlertBanner({ variant, children, action, className }: AlertBannerProps) {
  return (
    <div
      role="status"
      data-variant={variant}
      className={cn(
        'flex flex-col gap-[8px] rounded-md px-[16px] py-[12px] text-text-sm sm:flex-row sm:items-center sm:gap-[16px]',
        variant === 'investigation'
          ? 'border border-dashed border-saffron bg-inv-bg text-fg'
          : 'border border-saffron bg-saffron text-ink',
        className,
      )}
    >
      <span className="flex min-w-0 flex-1 items-start gap-[10px]">
        <span aria-hidden className="relative mt-[6px] size-[8px] shrink-0">
          {variant === 'investigation' ? (
            <>
              <span className="absolute inset-0 rounded-pill bg-saffron" />
              <Pulse className="absolute inset-0 rounded-pill bg-saffron" />
            </>
          ) : (
            <span className="absolute inset-0 rounded-pill bg-ink" />
          )}
        </span>
        <span className="min-w-0">{children}</span>
      </span>
      {action && <span className="shrink-0 font-medium">{action}</span>}
    </div>
  );
}
