'use client';

// One place to turn a failed call into the user-facing sentence from messages (errors.*).
import { useTranslations } from 'next-intl';
import { useCallback } from 'react';

import { ApiError } from './client';

export function useErrorText() {
  const tErr = useTranslations('errors');
  return useCallback(
    (e: unknown): { text: string; code: string } => {
      const code = e instanceof ApiError ? e.code : 'E_INTERNAL';
      const key = code as 'E_INTERNAL';
      return { code, text: tErr.has(key) ? tErr(key, { limitMb: '' }) : tErr('E_INTERNAL') };
    },
    [tErr],
  );
}
