// Public record pages (the passport, P73): only the display face for the lot code is loaded, so the
// page preloads no showcase font it doesn't use (Lighthouse ≥ 90 on /p/[slug]).
import { passportFontVariables } from '../../fonts';

import type { ReactNode } from 'react';

export default function PublicLayout({ children }: { children: ReactNode }) {
  return <div className={`${passportFontVariables} font-stacks`}>{children}</div>;
}
