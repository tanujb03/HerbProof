'use client';

// The Trace HUD background (screen 21): seeded contour lines in --contour over the dot grid. The
// lines are the same for the same lot code (see contours.ts). In the night lab the --contour token
// (6 % paper) disappears on the canvas, so the lines take the HUD colour at 30 % there (screen 21:
// "contour lines visible").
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
      <g
        fill="none"
        strokeWidth="1.2"
        vectorEffect="non-scaling-stroke"
        className="stroke-contour dark:stroke-hud dark:[stroke-opacity:0.3]"
      >
        {paths.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
    </svg>
  );
}
