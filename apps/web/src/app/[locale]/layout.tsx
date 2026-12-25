import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';

import { routing } from '@/lib/i18n/config';
import { themeScript } from '@/lib/theme/themeScript';

import { appFontVariables } from '../fonts';

import type { Metadata } from 'next';
import '../globals.css';

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t('app.name') };
}

export default async function LocaleLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  return (
    // data-theme is set by the inline script before paint, so React must not complain about it.
    <html lang={locale} className={appFontVariables} suppressHydrationWarning>
      <head>
        {/* A fixed local script (no user input): it applies the saved theme before first paint. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      {/* No providers here: each route group mounts what it needs (AppProviders for the app,
          auth, showcase and dev routes; the public passport only its locale). */}
      <body>{children}</body>
    </html>
  );
}
