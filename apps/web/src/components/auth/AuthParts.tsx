'use client';

// Auth form parts (screen 03): password input with show/hide, the 4-segment meter, the form-level
// error banner (focus moves to it), the submit button with a fixed-width 3-dot loader, and the
// cold-start helper that appears after 4 s of waiting.
import { Eye, EyeOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  forwardRef,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { passwordScore } from '@herbproof/shared';

export const PasswordInput = forwardRef<HTMLInputElement, ComponentProps<'input'>>(
  function PasswordInput({ className, ...props }, ref) {
    const t = useTranslations('auth');
    const [shown, setShown] = useState(false);
    return (
      <div className="relative">
        <Input
          ref={ref}
          type={shown ? 'text' : 'password'}
          className={cn('pr-[40px]', className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => {
            setShown((s) => !s);
          }}
          aria-label={shown ? t('hidePassword') : t('showPassword')}
          aria-pressed={shown}
          className="absolute right-[2px] top-1/2 grid size-[32px] -translate-y-1/2 place-items-center rounded-sm text-fg-muted hover:text-fg pointer-coarse:size-[40px]"
        >
          {shown ? (
            <EyeOff aria-hidden className="size-[16px]" />
          ) : (
            <Eye aria-hidden className="size-[16px]" />
          )}
        </button>
      </div>
    );
  },
);

const SEGMENT_FILL = ['bg-stone', 'bg-resin', 'bg-resin', 'bg-lime'] as const;

/** 4 segments, 4 px tall, gap 4; stone → resin → lime by score (shared `passwordScore`). */
export function PasswordMeter({ password, id }: { password: string; id?: string }) {
  const t = useTranslations('auth.meter');
  const score = passwordScore(password);
  const fill = score > 0 ? SEGMENT_FILL[score - 1] : undefined;
  return (
    <div id={id} className="mt-[8px]">
      <div
        role="meter"
        aria-label={t('label')}
        aria-valuemin={0}
        aria-valuemax={4}
        aria-valuenow={score}
        aria-valuetext={t(`levels.${String(score)}` as 'levels.0')}
        data-score={score}
        className="grid grid-cols-4 gap-[4px]"
      >
        {[1, 2, 3, 4].map((i) => (
          <span
            key={i}
            data-on={i <= score || undefined}
            className={cn(
              'h-[4px] rounded-pill transition-colors duration-[var(--dur-2)]',
              i <= score && fill ? fill : 'bg-border',
            )}
          />
        ))}
      </div>
      <p className="mt-[6px] text-text-xs text-fg-muted">{t('helper')}</p>
    </div>
  );
}

/** Form-level error: saffron-light banner; focus moves here when it appears (screen 03 §3). */
export const FormBanner = forwardRef<HTMLDivElement, { children: ReactNode }>(function FormBanner(
  { children },
  ref,
) {
  return (
    <div
      ref={ref}
      role="alert"
      tabIndex={-1}
      className="rounded-md border border-bad-border bg-bad-bg px-[12px] py-[10px] text-text-sm text-fg focus:outline-none focus-visible:outline-none"
    >
      {children}
    </div>
  );
});

/** Focus the banner each time its message changes to a non-empty value. */
export function useBannerFocus(message: string | null) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (message) ref.current?.focus();
  }, [message]);
  return ref;
}

/** True once `pending` has lasted 4 s (the free-tier API may be waking up). */
export function useColdHint(pending: boolean, afterMs = 4000): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!pending) return;
    const id = setTimeout(() => {
      setLate(true);
    }, afterMs);
    return () => {
      clearTimeout(id);
      setLate(false);
    };
  }, [pending, afterMs]);
  return pending && late;
}

/** Full-width primary submit. While pending, a 3-dot loader replaces the label at the same width. */
export function AuthSubmit({
  pending,
  children,
  variant = 'primary',
}: {
  pending: boolean;
  children: ReactNode;
  variant?: 'primary' | 'accent';
}) {
  const t = useTranslations('auth');
  const late = useColdHint(pending);
  return (
    <div>
      <Button
        type="submit"
        variant={variant}
        size="lg"
        className="relative w-full"
        aria-busy={pending || undefined}
        disabled={pending}
      >
        <span className={cn('inline-flex items-center gap-[8px]', pending && 'invisible')}>
          {children}
          <span aria-hidden>→</span>
        </span>
        {pending && (
          <span aria-hidden className="absolute inset-0 grid place-items-center tracking-[0.3em]">
            •••
          </span>
        )}
      </Button>
      <p aria-live="polite" className="mt-[8px] min-h-[18px] text-text-xs text-fg-muted">
        {late ? t('waking') : ''}
      </p>
    </div>
  );
}

/** "─── or ───" divider. */
export function OrDivider({ label }: { label: string }) {
  return (
    <div className="my-[4px] flex items-center gap-[12px] text-text-xs text-fg-muted">
      <span aria-hidden className="h-px flex-1 bg-divider" />
      {label}
      <span aria-hidden className="h-px flex-1 bg-divider" />
    </div>
  );
}

/** Title + subtitle block of every auth form. */
export function AuthHeading({ title, sub }: { title: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-[28px]">
      <h1 className="text-text-xl font-semibold text-fg">{title}</h1>
      {sub && <p className="mt-[6px] text-text-sm text-fg-muted">{sub}</p>}
    </div>
  );
}
