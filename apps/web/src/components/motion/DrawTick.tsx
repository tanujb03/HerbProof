// MI-15 Field confirm tick (DS §5.3): a 12 px ✓ drawn by stroke-dashoffset (220 ms), shown after the
// label on a valid blur (and on Copilot fills). Reduced motion → it simply appears. Decorative: the
// field's own state carries the meaning.
import { cn } from '@/lib/utils';

export function DrawTick({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 12 12"
      width={12}
      height={12}
      fill="none"
      className={cn('draw-tick inline-block shrink-0 text-ok-fg', className)}
    >
      <path
        d="M2 6.5 4.8 9.2 10 3"
        pathLength={1}
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
