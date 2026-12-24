// SpecBand (screen 17 motion): a thin bar with the spec's acceptable zone and a marker for the
// entered value. The marker slides to its place (translateX, 240 ms; reduced motion → no slide) and
// turns saffron when the value is out of spec. Report-only parameters have no band.
import { cn } from '@/lib/utils';

export interface BandInput {
  limitType: 'MAX' | 'MIN' | 'RANGE' | 'REPORT_ONLY';
  min: string | null;
  max: string | null;
}

/** Zone and marker positions in % of the bar, or null when there is nothing to draw. */
export function bandGeometry(p: BandInput, value: number | null) {
  const min = p.min === null ? null : Number(p.min);
  const max = p.max === null ? null : Number(p.max);
  let lo: number;
  let hi: number;
  let zone: [number, number];
  if (p.limitType === 'MAX' && max !== null && max > 0) {
    lo = 0;
    hi = max * 1.5;
    zone = [0, max];
  } else if (p.limitType === 'MIN' && min !== null && min > 0) {
    lo = 0;
    hi = min * 2;
    zone = [min, hi];
  } else if (p.limitType === 'RANGE' && min !== null && max !== null && max > min) {
    const pad = (max - min) * 0.5;
    lo = Math.max(0, min - pad);
    hi = max + pad;
    zone = [min, max];
  } else return null;
  const pct = (x: number) => Math.min(100, Math.max(0, ((x - lo) / (hi - lo)) * 100));
  return {
    zone: [pct(zone[0]), pct(zone[1])] as const,
    marker: value === null || Number.isNaN(value) ? null : pct(value),
  };
}

export function SpecBand({
  spec,
  value,
  out,
  className,
}: {
  spec: BandInput;
  value: number | null;
  out: boolean;
  className?: string;
}) {
  const g = bandGeometry(spec, value);
  if (!g) return null;
  return (
    <span
      aria-hidden
      className={cn('relative block h-[6px] w-full rounded-pill bg-bg-subtle', className)}
    >
      <span
        className="absolute inset-y-0 rounded-pill bg-ok-bg ring-1 ring-ok-border"
        style={{ left: `${String(g.zone[0])}%`, width: `${String(g.zone[1] - g.zone[0])}%` }}
      />
      {g.marker !== null && (
        // The wrapper is as wide as the bar, so translateX(%) moves the marker by % of the bar.
        <span
          className="absolute inset-0 transition-transform duration-[240ms] ease-[var(--ease-out)] reduced:transition-none"
          style={{ transform: `translateX(${String(g.marker)}%)` }}
        >
          <span
            data-testid="band-marker"
            className={cn(
              'absolute left-0 top-1/2 block size-[10px] -translate-x-1/2 -translate-y-1/2 rounded-pill border-2 border-bg-card transition-colors duration-[240ms]',
              out ? 'bg-saffron' : 'bg-fg',
            )}
          />
        </span>
      )}
    </span>
  );
}
