// MI-25 Activation ring (DS §5.3), around the Copilot orb while listening or running: a conic
// gradient rotates 2.4 s per turn (.activation-ring, tokens.css) and its glow breathes ±15% at 1.2 s.
// Reduced motion → a static ring. Inactive → just the children.
import { cn } from '@/lib/utils';

import type { ReactNode } from 'react';

const ringMask =
  '[mask:radial-gradient(farthest-side,transparent_calc(100%-2px),white_calc(100%-2px))]';

export function ActivationRing({
  active,
  children,
  className,
}: {
  active: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span className={cn('relative inline-flex rounded-pill', className)}>
      {active && (
        <>
          <span
            aria-hidden
            data-testid="activation-glow"
            className="activation-ring activation-glow absolute -inset-[4px] rounded-pill blur-[8px]"
          />
          <span
            aria-hidden
            data-testid="activation-ring"
            className={cn('activation-ring absolute -inset-[3px] rounded-pill', ringMask)}
          />
        </>
      )}
      <span className="relative inline-flex">{children}</span>
    </span>
  );
}
