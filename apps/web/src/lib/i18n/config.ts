// Locales (SDD §16.5): English is complete; Hindi and Marathi cover field-role screens.
import { defineRouting } from 'next-intl/routing';

export const locales = ['en', 'hi', 'mr'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';

export const routing = defineRouting({
  locales,
  defaultLocale,
  // `/lots` for English, `/hi/lots` and `/mr/lots` for the others.
  localePrefix: 'as-needed',
  localeCookie: { name: 'NEXT_LOCALE' },
});
