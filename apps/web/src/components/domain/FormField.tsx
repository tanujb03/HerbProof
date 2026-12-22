'use client';

// FormField (DS §9.2): label · control · helper or error, wired for accessibility. MI-15: a drawn
// tick after the label once the field is valid (`valid`); MI-16: the control shakes and the message
// drops in when `error` changes. `labelStyle="mono"` is the auth/readout label (mono 11 uppercase
// muted, screen 03). The control receives id / aria-invalid / aria-describedby from the caller via
// `fieldProps(...)`.
import { useId, type ReactNode } from 'react';

import { DrawTick } from '@/components/motion/DrawTick';
import { ErrorMessage, ShakeOnError } from '@/components/motion/ShakeOnError';
import { FieldMessage, Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export interface FormFieldProps {
  label: ReactNode;
  /** Renders the control; spread `a11y` onto the input/trigger. */
  children: (a11y: {
    id: string;
    'aria-invalid': boolean | undefined;
    'aria-describedby': string | undefined;
  }) => ReactNode;
  error?: string | null;
  hint?: ReactNode;
  valid?: boolean;
  required?: boolean;
  labelStyle?: 'default' | 'mono';
  /** Right side of the label row (e.g. "Forgot password?"). */
  aside?: ReactNode;
  className?: string;
}

export function FormField({
  label,
  children,
  error,
  hint,
  valid = false,
  required = false,
  labelStyle = 'default',
  aside,
  className,
}: FormFieldProps) {
  const id = useId();
  const msgId = `${id}-msg`;
  const describedBy = error || hint ? msgId : undefined;
  return (
    <div className={cn('flex flex-col', className)}>
      <div className="flex items-center justify-between gap-[8px]">
        <Label
          htmlFor={id}
          required={required}
          className={cn(
            labelStyle === 'mono' &&
              'font-mono text-[11px] font-normal uppercase tracking-[0.08em] text-fg-muted',
          )}
        >
          {label}
          {valid && !error && <DrawTick />}
        </Label>
        {aside}
      </div>
      <ShakeOnError error={error}>
        {children({
          id,
          'aria-invalid': error ? true : undefined,
          'aria-describedby': describedBy,
        })}
      </ShakeOnError>
      {error ? (
        <ErrorMessage id={msgId} className="mt-[6px]">
          {error}
        </ErrorMessage>
      ) : hint ? (
        <FieldMessage id={msgId}>{hint}</FieldMessage>
      ) : null}
    </div>
  );
}
