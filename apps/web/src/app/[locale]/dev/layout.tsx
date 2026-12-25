// Dev galleries (/dev/*): the full app providers, like /app.
import { AppProviders } from '../../AppProviders';

import type { ReactNode } from 'react';

export default function DevLayout({ children }: { children: ReactNode }) {
  return <AppProviders>{children}</AppProviders>;
}
