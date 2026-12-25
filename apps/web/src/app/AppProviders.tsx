// The app-wide providers (all messages on the client, TanStack Query, tooltips, toasts, the waking
// banner, the resin wipe). The route groups that need them mount this; the root [locale] layout
// doesn't, so public record pages (/p/[slug]) hydrate only their own small client parts
// (screen 29: Lighthouse ≥ 90 performance).
import { NextIntlClientProvider } from 'next-intl';

import { Providers } from './providers';

import type { ReactNode } from 'react';

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <NextIntlClientProvider>
      <Providers>{children}</Providers>
    </NextIntlClientProvider>
  );
}
