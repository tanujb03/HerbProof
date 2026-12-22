'use client';

// Shared auth schemas use message keys (`email`, `passwordShort`, …): translate them here.
import { useTranslations } from 'next-intl';

import type { FieldError } from 'react-hook-form';

export function useFieldError() {
  const t = useTranslations('auth.errors');
  return (e: FieldError | undefined): string | null => {
    if (!e) return null;
    const key = e.message ?? 'generic';
    return t.has(key as 'generic') ? t(key as 'generic') : t('generic');
  };
}
