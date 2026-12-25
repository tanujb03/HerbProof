// Fonts (P50, DS §3) via next/font/google: self-hosted at build time, `display: swap`.
// next/font preloads every font a module defines on every route that imports the module, so the
// families are split by surface (10a): this file = the workspace families (root layout, every
// route); fonts-showcase.ts = Unbounded, Instrument Serif, Kalam (showcase, auth, /app accents);
// fonts-passport.ts = Unbounded 600 only (the public passport).
import { Geist, Geist_Mono, Noto_Sans_Devanagari, Noto_Serif_Devanagari } from 'next/font/google';

export const geist = Geist({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
  variable: '--font-geist',
});
export const geistMono = Geist_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  display: 'swap',
  variable: '--font-geist-mono',
});
export const notoSansDeva = Noto_Sans_Devanagari({
  subsets: ['devanagari', 'latin'],
  weight: ['400', '500', '800'],
  display: 'swap',
  // Not preloaded: unicode-range fetches them only where Devanagari text appears (hi / mr), so
  // English pages (e.g. the public passport) don't pay ~170 KB of font before their LCP.
  preload: false,
  variable: '--font-noto-sans-deva',
});
export const notoSerifDeva = Noto_Serif_Devanagari({
  subsets: ['devanagari', 'latin'],
  weight: ['400'],
  display: 'swap',
  // Not preloaded: unicode-range fetches them only where Devanagari text appears (hi / mr), so
  // English pages (e.g. the public passport) don't pay ~170 KB of font before their LCP.
  preload: false,
  variable: '--font-noto-serif-deva',
});

/** Classes for <html>: the workspace families. */
export const appFontVariables = [
  geist.variable,
  geistMono.variable,
  notoSansDeva.variable,
  notoSerifDeva.variable,
].join(' ');
