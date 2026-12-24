// /app/settings/{org,members,partners,profile} (screen 28).
import { Suspense } from 'react';

import { SettingsPage, type SettingsTab } from '@/features/org/SettingsPages';

const TABS: SettingsTab[] = ['org', 'members', 'partners', 'profile'];

export default async function Page({ params }: { params: Promise<{ tab: string }> }) {
  const { tab } = await params;
  return (
    <Suspense>
      <SettingsPage tab={TABS.includes(tab as SettingsTab) ? (tab as SettingsTab) : 'profile'} />
    </Suspense>
  );
}
