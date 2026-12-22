// /dev/motion (P56b): every micro-interaction (MI-01 … MI-32, DS §5.3) live, in both themes, with a
// reduced-motion toggle that forces each entry's fallback. Not available in production.
import { notFound } from 'next/navigation';

import { MotionLab } from './MotionLab';

export default function MotionPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <MotionLab />;
}
