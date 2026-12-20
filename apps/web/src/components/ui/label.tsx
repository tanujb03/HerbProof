'use client';

// Label (P51, DS §9.2): text-xs 500, 6 px above the field. `required` adds a saffron "·" marker
// (the field itself carries aria-required).
import { AlertCircle } from 'lucide-react';
import { Label as LabelPrimitive } from 'radix-ui';
import * as React from 'react';

import { cn } from '@/lib/utils';

function Label({
  className,
  required,
  children,
  ...props
}: React.ComponentProps<typeof LabelPrimitive.Root> & { required?: boolean }) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(
        'mb-[6px] inline-flex select-none items-center gap-[4px] text-text-xs font-medium text-fg peer-disabled:opacity-50',
        className,
      )}
      {...props}
    >
      {children}
      {required && (
        <span aria-hidden className="text-saffron">
          ·
        </span>
      )}
    </LabelPrimitive.Root>
  );
}

/** Helper / error text under a field (DS §9.2): error = bad-fg with the alert-circle icon. */
function FieldMessage({
  error,
  children,
  id,
}: {
  error?: boolean;
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <p
      id={id}
      role={error ? 'alert' : undefined}
      className={cn(
        'mt-[6px] flex items-center gap-[4px] text-text-xs',
        error ? 'text-bad-fg' : 'text-fg-muted',
      )}
    >
      {error && <AlertCircle aria-hidden className="size-[14px] shrink-0" />}
      {children}
    </p>
  );
}

export { FieldMessage, Label };
