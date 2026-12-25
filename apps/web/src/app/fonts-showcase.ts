// Showcase families (P50, DS §3): Unbounded, Instrument Serif, Kalam. Imported only by the showcase,
// auth and /app layouts, so the public passport and other routes never preload them (see fonts.ts).
import { Instrument_Serif, Kalam, Unbounded } from 'next/font/google';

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

/** Classes for the (marketing) wrapper: the showcase families. */
export const showcaseFontVariables = [
  unbounded.variable,
  instrumentSerif.variable,
  kalam.variable,
].join(' ');
/** Classes for the /app shell: Unbounded (collapsed org monogram) and Kalam (tour hint line). */
export const workspaceAccentFontVariables = [unbounded.variable, kalam.variable].join(' ');
