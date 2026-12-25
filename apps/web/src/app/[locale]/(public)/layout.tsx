// Public record pages (the passport, P73): only the display face for the lot code is loaded, so the
// page preloads no showcase font it doesn't use, and none of the app's providers (Lighthouse ≥ 90 on
// /p/[slug]). No client i18n provider either: the page renders its text on the server and hands its
// few client parts their strings as props, so intl-messageformat stays off the public bundle.
import { passportFontVariables } from '../../fonts-passport';

import type { ReactNode } from 'react';

export default function PublicLayout({ children }: { children: ReactNode }) {
  return <div className={`${passportFontVariables} font-stacks`}>{children}</div>;
}
