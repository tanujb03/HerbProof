// Auth panel poster (screen 03): the rendered specimen posters in `public/posters/` (a resin block
// with an ashwagandha root on the contour field), light or dark with the auth theme. Static images,
// no WebGL on auth routes. Crossfades in over 400 ms (CSS `poster-in`; reduced motion → instant).
import Image from 'next/image';

import { cn } from '@/lib/utils';

export function SpecimenPoster({ alt, className }: { alt: string; className?: string }) {
  return (
    <figure role="img" aria-label={alt} className={cn('poster-in absolute inset-0', className)}>
      <Image
        src="/posters/hero-light.webp"
        alt=""
        fill
        preload
        sizes="(min-width: 1024px) calc(100vw - 480px), 0px"
        className="object-cover dark:hidden"
      />
      <Image
        src="/posters/hero-dark.webp"
        alt=""
        fill
        preload
        sizes="(min-width: 1024px) calc(100vw - 480px), 0px"
        className="hidden object-cover dark:block"
      />
    </figure>
  );
}
