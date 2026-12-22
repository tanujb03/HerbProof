// MI-06 Arrow nudge (DS §5.3): inside a Button (group/button) the → moves +4 px on hover (180 ms).
// The press (scale .98) is the Button's own MI-07. Reduced motion → press only (the arrow stays).
import { cn } from '@/lib/utils';

export function ArrowNudge({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'transition-transform duration-[var(--dur-2)] ease-[var(--ease-out)] group-hover/button:translate-x-[4px] reduced:group-hover/button:translate-x-0',
        className,
      )}
    >
      →
    </span>
  );
}
