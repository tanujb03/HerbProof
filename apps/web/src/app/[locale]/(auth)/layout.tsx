// Auth routes (screens 03, 04): the split shell, dark by default. Showcase fonts load here (Instrument
// Serif for the caption, Unbounded for the wordmark), never in /app.
import { AuthShell } from '@/components/auth/AuthShell';

import { AppProviders } from '../../AppProviders';
import { showcaseFontVariables } from '../../fonts-showcase';

import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { robots: { index: false } };

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`${showcaseFontVariables} font-stacks`}>
      <AppProviders>
        <AuthShell>{children}</AuthShell>
      </AppProviders>
    </div>
  );
}
