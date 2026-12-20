'use client';

// Error (screen 31): the error code in mono + plain copy, Try again, Copy error code. Copy comes from
// errors.E_* when the code is known, else the generic states.error text.
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { notify } from '@/lib/toast';
import { cn } from '@/lib/utils';

export function ErrorState({
  code,
  onRetry,
  className,
}: {
  code: string;
  onRetry?: () => void;
  className?: string;
}) {
  const t = useTranslations('states.error');
  const te = useTranslations('errors');
  const known = te.has(code as never);
  return (
    <div
      role="alert"
      className={cn(
        'mx-auto flex max-w-[420px] flex-col items-center gap-[8px] px-[16px] py-[32px] text-center',
        className,
      )}
    >
      <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-bad-fg">{code}</span>
      <h2 className="text-text-lg font-semibold text-fg">
        {known ? te(code as never) : t('title')}
      </h2>
      <p className="text-text-sm text-fg-muted">{t('body')}</p>
      <div className="mt-[8px] flex flex-wrap justify-center gap-[8px]">
        {onRetry && (
          <Button variant="primary" onClick={onRetry}>
            {t('retry')}
          </Button>
        )}
        <Button
          variant="secondary"
          onClick={() => {
            void navigator.clipboard.writeText(code);
            notify.info(t('copied'));
          }}
        >
          {t('copy')}
        </Button>
      </div>
    </div>
  );
}
