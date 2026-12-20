// Textarea (P51, DS §9.2): the Input field styles, multi-line.
import * as React from 'react';

import { cn } from '@/lib/utils';

import { fieldClasses } from './input';

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(fieldClasses, 'min-h-[88px] py-[8px] leading-[22px]', className)}
      {...props}
    />
  );
}

export { Textarea };
