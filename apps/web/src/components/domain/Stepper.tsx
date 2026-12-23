'use client';

// Stepper (screen 05): horizontal steps; each a 24 px circle with a mono number + a text-sm label.
// Done = lime fill + ink check · current = ink fill + cream number · future = hairline outline.
// Connectors are 1 px lines that turn ink when the step before them is done. A 2 px lime bar slides
// under the current step (MI-17 SlidingIndicator; reduced motion → instant).
import { Check } from 'lucide-react';
import { Fragment } from 'react';

import { SlidingIndicator } from '@/components/motion/SlidingIndicator';
import { cn } from '@/lib/utils';

export interface StepperProps {
  steps: readonly string[];
  /** 0-based index of the current step; `steps.length` means all done. */
  current: number;
  label: string;
  className?: string;
}

export function Stepper({ steps, current, label, className }: StepperProps) {
  return (
    <nav aria-label={label} className={cn('relative', className)}>
      <ol className="flex items-center gap-[8px] pb-[10px]">
        {steps.map((step, i) => {
          const state = i < current ? 'done' : i === current ? 'current' : 'future';
          return (
            <Fragment key={step}>
              {i > 0 && (
                <li
                  aria-hidden
                  className={cn(
                    'h-px min-w-[12px] flex-1 transition-colors duration-[var(--dur-3)]',
                    i <= current ? 'bg-fg' : 'bg-border',
                  )}
                />
              )}
              <li
                data-state={state}
                data-current={state === 'current' || undefined}
                aria-current={state === 'current' ? 'step' : undefined}
                className="flex shrink-0 items-center gap-[8px]"
              >
                <span
                  className={cn(
                    'grid size-[24px] place-items-center rounded-pill border font-mono text-[11px]',
                    state === 'done' && 'border-lime bg-lime text-ink',
                    state === 'current' && 'border-fg bg-fg text-bg-canvas',
                    state === 'future' && 'border-border text-fg-muted',
                  )}
                >
                  {state === 'done' ? <Check aria-hidden className="size-[14px]" /> : i + 1}
                </span>
                <span
                  className={cn(
                    'hidden text-text-sm sm:inline',
                    state === 'future' ? 'text-fg-muted' : 'text-fg',
                    state === 'current' && 'font-medium',
                  )}
                >
                  {step}
                </span>
                <span className="sr-only sm:hidden">{step}</span>
              </li>
            </Fragment>
          );
        })}
      </ol>
      <SlidingIndicator selector='[data-current="true"]' axis="x" />
    </nav>
  );
}
