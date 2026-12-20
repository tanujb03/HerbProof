// Any unknown path under a locale renders that locale's 404 (next-intl: the catch-all makes
// `[locale]/not-found.tsx` handle unmatched URLs, with messages available).
import { notFound } from 'next/navigation';

export default function CatchAll() {
  notFound();
}
