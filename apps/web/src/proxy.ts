// Next.js 16 "proxy" (formerly middleware): locale detection + NEXT_LOCALE cookie.
import createMiddleware from 'next-intl/middleware';

import { routing } from './lib/i18n/config';

export default createMiddleware(routing);

export const config = {
  // Everything except the API rewrite, Next internals and files with an extension.
  matcher: ['/((?!api|_next|_vercel|.*[.].*).*)'],
};
