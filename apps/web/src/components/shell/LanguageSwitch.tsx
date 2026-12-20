'use client';

// EN | हि | म segmented switch (screen 00 §3): replaces the locale prefix; next-intl's proxy keeps the
// NEXT_LOCALE cookie in step.
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { locales, type Locale } from '@/lib/i18n/config';
import { getPathname, usePathname } from '@/lib/i18n/navigation';
import { cn } from '@/lib/utils';

export function LanguageSwitch({ className }: { className?: string }) {
  const t = useTranslations('shell.language');
  const locale = useLocale();
  const pathname = usePathname();
  const search = useSearchParams();
  const [pending, setPending] = useState(false);

  // Each locale has its own root layout (<html lang>), so this is a full navigation, as Next would
  // do anyway; it also keeps the pre-paint theme script out of client re-renders.
  const go = (next: Locale) => {
    const qs = search.toString();
    setPending(true);
    window.location.assign(
      getPathname({ href: qs ? `${pathname}?${qs}` : pathname, locale: next }),
    );
  };

  return (
    <div
      role="group"
      aria-label={t('label')}
      aria-busy={pending || undefined}
      className={cn('flex h-[28px] rounded-sm border border-border p-[2px]', className)}
    >
      {locales.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={locale === l}
          aria-label={t(`${l}Name`)}
          onClick={() => {
            if (l !== locale) go(l);
          }}
          className={cn(
            'min-w-[28px] rounded-xs px-[6px] font-mono text-[12px] leading-none text-fg-muted pointer-coarse:min-h-[40px]',
            locale === l && 'bg-bg-subtle text-fg',
          )}
        >
          {t(l)}
        </button>
      ))}
    </div>
  );
}
