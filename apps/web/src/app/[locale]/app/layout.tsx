// /app (screen 00): the workspace shell around every app page.

import { workspaceAccentFontVariables } from '@/app/fonts';
import { AppShell } from '@/components/shell/AppShell';

import type { ReactNode } from 'react';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`${workspaceAccentFontVariables} font-stacks`}>
      <AppShell>{children}</AppShell>
    </div>
  );
}
