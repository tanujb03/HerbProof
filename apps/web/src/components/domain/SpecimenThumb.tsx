// Specimen thumbnail (shell §5, v1.4): the page's "object", left of the title on My Work, Lot
// detail, Trace and Passport. A resin block (radius 10): resin gradient, dark root strokes (the
// root sketch, masked in root-brown), a 2 px lime scanner line at 38 %, a soft top-left highlight
// and a drop shadow (shadow-2: light only; dark uses its border). A 10 px saffron flag dot with
// the MI-22 pulse when the lot is flagged. MI-10: tilts on hover (reduced motion: still).
// 64 px, 48 px under 768 px (`size="sm"` = 48 everywhere, e.g. the lots preview rail).
import { Pulse } from '@/components/motion/Pulse';
import { cn } from '@/lib/utils';

export interface SpecimenThumbProps {
  flagged?: boolean;
  recalled?: boolean;
  size?: 'md' | 'sm';
  className?: string;
}

export function SpecimenThumb({
  flagged = false,
  recalled = false,
  size = 'md',
  className,
}: SpecimenThumbProps) {
  return (
    <span
      aria-hidden
      data-flagged={flagged || undefined}
      className={cn(
        'group/thumb relative block shrink-0',
        size === 'md' ? 'size-[48px] md:size-[64px]' : 'size-[48px]',
        className,
      )}
    >
      <span
        className={cn(
          'absolute inset-0 overflow-hidden rounded-lg shadow-2 transition-transform duration-[var(--dur-2)] ease-[var(--ease-out)] group-hover/thumb:rotate-[-4deg] group-hover/thumb:scale-[1.03] reduced:group-hover/thumb:rotate-0 reduced:group-hover/thumb:scale-100',
          recalled ? 'bg-saffron' : 'bg-[image:var(--resin-gradient)]',
          'border border-resin-deep/40',
        )}
      >
        {/* Dark root strokes */}
        <span
          className="absolute inset-[14%] bg-root-brown/85 [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain]"
          style={{ maskImage: 'url(/sketches/empty-root.svg)' }}
        />
        {/* Soft top-left highlight */}
        <span className="absolute inset-0 bg-[image:var(--resin-highlight)]" />
        {/* Scanner line at 38 % */}
        <span className="absolute inset-x-0 top-[38%] h-[2px] bg-lime opacity-90" />
      </span>
      {flagged && (
        <>
          <span className="absolute -right-[3px] -top-[3px] size-[10px] rounded-pill border-2 border-bg-canvas bg-saffron" />
          <Pulse className="absolute -right-[3px] -top-[3px] size-[10px] rounded-pill bg-saffron" />
        </>
      )}
    </span>
  );
}
