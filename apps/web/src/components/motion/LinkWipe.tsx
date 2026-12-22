// MI-04 Link wipe (DS §5.3): a 1 px underline at 30%; on hover a 2 px lime bar wipes left → right
// under the text (180 ms); on leave it wipes out to the right. Reduced motion → colour only.
// Pure CSS (.link-wipe in styles/motion.css); pass `asChild`-style by spreading onto your own <a>
// with `linkWipeClass`, or use <LinkWipe> for a plain anchor.
import { cn } from '@/lib/utils';

import type { ComponentProps } from 'react';

export const linkWipeClass = 'link-wipe';

export function LinkWipe({ className, ...props }: ComponentProps<'a'>) {
  return <a className={cn(linkWipeClass, className)} {...props} />;
}
