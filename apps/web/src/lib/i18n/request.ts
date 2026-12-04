import { notFound } from 'next/navigation';
import * as rootParams from 'next/root-params';
import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';

import { routing } from './config';

export default getRequestConfig(async ({ locale }) => {
  // `locale` is only set when a caller passes one explicitly (e.g. getTranslations({ locale })).
  let resolved = locale;
  if (!resolved) {
    const paramValue = await rootParams.locale();
    if (!hasLocale(routing.locales, paramValue)) notFound();
    resolved = paramValue;
  }
  const messages = (await import(`../../messages/${resolved}.json`)) as { default: Messages };

  return { locale: resolved, messages: messages.default };
});
