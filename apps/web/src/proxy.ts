// Next.js 16 "proxy" (formerly middleware): locale detection + NEXT_LOCALE cookie. The public
// passport (`/p/[slug]`, any locale) may be cached by a CDN for 30 s and served stale for 60 s more
// (P73); it holds no per-user data.
import createMiddleware from 'next-intl/middleware';

import { routing } from './lib/i18n/config';

import type { NextRequest } from 'next/server';

const intl = createMiddleware(routing);
const PASSPORT = /^\/(?:(?:en|hi|mr)\/)?p\/[^/]+\/?$/;

export default function proxy(request: NextRequest) {
  const response = intl(request);
  if (PASSPORT.test(request.nextUrl.pathname) && response.status === 200) {
    response.headers.set('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
    // A shared cache must never store (and replay) a visitor's locale cookie.
    response.headers.delete('set-cookie');
    // next-intl picks the locale of a locale-less /p/… from these: cache one copy per language.
    response.headers.set('Vary', 'Accept-Language, Cookie');
  }
  return response;
}

export const config = {
  // Everything except the API rewrite, Next internals and files with an extension.
  matcher: ['/((?!api|_next|_vercel|.*[.].*).*)'],
};
