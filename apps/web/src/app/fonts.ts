// Fonts (P50, DS §3) via next/font/google: self-hosted at build time, `display: swap`.
// Workspace families load everywhere; showcase families (Unbounded, Instrument Serif, Kalam) only
// in the (marketing) layout. /app lazy-loads Kalam when the Follow-the-lot tour is active (P85).
import {
  Geist,
  Geist_Mono,
  Instrument_Serif,
  Kalam,
  Noto_Sans_Devanagari,
  Noto_Serif_Devanagari,
  Unbounded,
} from 'next/font/google';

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
  variable: '--font-noto-sans-deva',
});
export const notoSerifDeva = Noto_Serif_Devanagari({
  subsets: ['devanagari', 'latin'],
  weight: ['400'],
  display: 'swap',
  variable: '--font-noto-serif-deva',
});

// Showcase only.
export const unbounded = Unbounded({
  subsets: ['latin'],
  weight: ['600', '800'],
  display: 'swap',
  variable: '--font-unbounded',
});
export const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: ['400'],
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--font-instrument-serif',
});
export const kalam = Kalam({
  subsets: ['latin', 'devanagari'],
  weight: ['400'],
  display: 'swap',
  variable: '--font-kalam',
});

/** Classes for <html>: the workspace families. */
export const appFontVariables = [
  geist.variable,
  geistMono.variable,
  notoSansDeva.variable,
  notoSerifDeva.variable,
].join(' ');
/** Classes for the (marketing) wrapper: the showcase families. */
export const showcaseFontVariables = [
  unbounded.variable,
  instrumentSerif.variable,
  kalam.variable,
].join(' ');
/** Classes for the /app shell: Unbounded (collapsed org monogram) and Kalam (tour hint line). */
export const workspaceAccentFontVariables = [unbounded.variable, kalam.variable].join(' ');
