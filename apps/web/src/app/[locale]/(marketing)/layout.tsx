// Showcase routes (landing, sandbox, auth, passport band): load the showcase font families here
// only (P50), so /app never downloads Unbounded, Instrument Serif or Kalam.
import { AppProviders } from '../../AppProviders';
import { showcaseFontVariables } from '../../fonts-showcase';

import type { ReactNode } from 'react';

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`${showcaseFontVariables} font-stacks`}>
      <AppProviders>{children}</AppProviders>
    </div>
  );
}
