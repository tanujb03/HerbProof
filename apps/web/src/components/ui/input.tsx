// Input (P51, DS §9.2): 36 px (44 on touch), radius 4, hairline border, card background. Focus: the
// global lime ring + ink border. Error (aria-invalid): saffron border. Disabled: subtle bg, muted text.
import * as React from 'react';

import { cn } from '@/lib/utils';

export const fieldClasses =
  'w-full min-w-0 rounded-sm border border-border bg-bg-card px-[10px] text-text-base text-fg transition-colors duration-[var(--dur-1)] placeholder:text-fg-muted/70 focus-visible:border-fg aria-invalid:border-saffron disabled:cursor-not-allowed disabled:bg-bg-subtle disabled:text-fg-muted';

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        fieldClasses,
        'h-[36px] pointer-coarse:h-[44px] file:border-0 file:bg-transparent file:text-text-sm file:font-medium',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
