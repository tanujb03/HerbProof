// Contour lines (DS §2.5): 1 px strokes in the `contour` token, 18 px apart, drawn as gently
// wandering isolines. Decorative and static (no motion), so it is aria-hidden. Used behind the auth
// specimen (screen 03) and later the trace canvas.
import { cn } from '@/lib/utils';

const W = 1200;
const H = 900;
const GAP = 18;

/** One isoline: a smooth path whose amplitude and phase drift with its index (deterministic). */
function isoline(i: number): string {
  const y0 = i * GAP;
  const amp = 14 + 10 * Math.sin(i * 0.37);
  const phase = i * 0.21;
  const pts: string[] = [];
  for (let x = 0; x <= W; x += 40) {
    const y = y0 + amp * Math.sin(x / 190 + phase) + 6 * Math.sin(x / 67 - phase * 2);
    pts.push(`${x === 0 ? 'M' : 'L'}${String(x)} ${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

const PATHS = Array.from({ length: Math.ceil(H / GAP) + 4 }, (_, i) => isoline(i - 2));

export function ContourLines({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox={`0 0 ${String(W)} ${String(H)}`}
      preserveAspectRatio="xMidYMid slice"
      className={cn('pointer-events-none absolute inset-0 h-full w-full text-contour', className)}
    >
      <g fill="none" stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke">
        {PATHS.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}
