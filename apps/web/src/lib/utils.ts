// cn(): clsx + tailwind-merge that knows the Specimen scale (P51). Without this, merge treats our
// font sizes (text-text-base, text-display-lg…) as colours and drops real colour classes such as
// text-bg-canvas, which made primary button labels invisible.
import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [
        {
          text: [
            'text-2xs',
            'text-xs',
            'text-sm',
            'text-base',
            'text-md',
            'text-lg',
            'text-xl',
            'text-2xl',
            'text-num-lg',
            'display-xxl',
            'display-xl',
            'display-lg',
            'stat',
            'serif-xl',
            'hand-lg',
            'lead',
            'mono-sm',
          ],
        },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
