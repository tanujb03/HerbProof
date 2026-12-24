// Tab label with a count pill (screens 13, 15, 16): "Incoming (1)". The pill is mono, muted when 0.
import { cn } from '@/lib/utils';

export function TabLabel({ label, count }: { label: string; count?: number | null }) {
  return (
    <span className="inline-flex items-center gap-[6px]">
      {label}
      {count !== undefined && count !== null && (
        <span
          className={cn(
            'rounded-pill px-[6px] py-px font-mono text-[10px] leading-[14px] tnum',
            count > 0 ? 'bg-fg text-bg-canvas' : 'bg-bg-subtle text-fg-muted',
          )}
        >
          {count}
        </span>
      )}
    </span>
  );
}
