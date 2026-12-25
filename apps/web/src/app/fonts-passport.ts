// The public passport's only display face (P73): its own module, so it preloads one file (see
// fonts.ts) and the passport preloads nothing from the showcase families.
import { Unbounded } from 'next/font/google';

/**
 * The public passport (P73) loads only Unbounded 600 for the lot code, `optional`: on a slow first
 * visit the code stays in the fallback face instead of swapping late (that swap was its LCP).
 */
export const unboundedPassport = Unbounded({
  subsets: ['latin'],
  weight: ['600'],
  display: 'optional',
  variable: '--font-unbounded',
});
export const passportFontVariables = unboundedPassport.variable;
