'use client';

// The Trace HUD background (screen 21): seeded contour lines in --contour over the dot grid. The
// lines are the same for the same lot code (see contours.ts).
import { useMemo } from 'react';

import { contourPaths } from './contours';

export function ContourField({ seed }: { seed: string }) {
  const paths = useMemo(() => contourPaths(seed), [seed]);
  return (
    <svg
      aria-hidden
      data-testid="contour-field"
      viewBox="0 0 1200 520"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 size-full"
    >
      <g fill="none" stroke="var(--contour)" strokeWidth="1.2" vectorEffect="non-scaling-stroke">
        {paths.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
    </svg>
  );
}
