// Tick rule (shell §5, v1.4, every page): 14 px under the page header, a 1 px `border` line with
// 5 px ticks every 48 px and a 56 × 3 px lime segment at the left end. Decorative.
import { cn } from '@/lib/utils';

export function TickRule({ className }: { className?: string }) {
  return (
    <div aria-hidden data-slot="tick-rule" className={cn('relative h-[6px] w-full', className)}>
      {/* the line */}
      <span className="absolute inset-x-0 bottom-0 h-px bg-border" />
      {/* 5 px ticks every 48 px */}
      <span className="absolute inset-x-0 bottom-0 h-[5px] bg-[image:linear-gradient(to_right,var(--border)_1px,transparent_1px)] bg-[length:48px_5px] bg-repeat-x" />
      {/* lime segment */}
      <span className="absolute bottom-0 left-0 h-[3px] w-[56px] bg-lime" />
    </div>
  );
}
