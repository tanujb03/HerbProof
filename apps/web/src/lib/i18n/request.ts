import { notFound } from 'next/navigation';
import * as rootParams from 'next/root-params';
import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';

import { routing } from './config';
import { mergeMessages } from './messages';

export default getRequestConfig(async ({ locale }) => {
  // `locale` is only set when a caller passes one explicitly (e.g. getTranslations({ locale })).
  let resolved = locale;
  if (!resolved) {
    const paramValue = await rootParams.locale();
    if (!hasLocale(routing.locales, paramValue)) notFound();
    resolved = paramValue;
  }
  const en = (await import('../../messages/en.json')).default;
  if (resolved === 'en') return { locale: resolved, messages: en };
  const own = (await import(`../../messages/${resolved}.json`)) as { default: Messages };
  return { locale: resolved, messages: mergeMessages(en, own.default) };
});
