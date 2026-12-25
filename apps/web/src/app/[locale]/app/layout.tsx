// /app (screen 00): the workspace shell around every app page.

import { AppProviders } from '@/app/AppProviders';
import { workspaceAccentFontVariables } from '@/app/fonts-showcase';
import { AppShell } from '@/components/shell/AppShell';

import type { ReactNode } from 'react';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`${workspaceAccentFontVariables} font-stacks`}>
      <AppProviders>
        <AppShell>{children}</AppShell>
      </AppProviders>
    </div>
  );
}
