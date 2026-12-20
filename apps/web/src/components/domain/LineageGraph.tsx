'use client';

// LineageGraph (DS §9.11): React Flow is loaded on the client only (next/dynamic, ssr:false), with a
// skeleton of the same box while it loads.
import dynamic from 'next/dynamic';

import { SkeletonBlock } from '@/components/states/Skeletons';

import type { LineageGraphCanvasProps } from './LineageGraphCanvas';

const Canvas = dynamic(() => import('./LineageGraphCanvas').then((m) => m.LineageGraphCanvas), {
  ssr: false,
  loading: () => <SkeletonBlock className="h-full min-h-[420px] w-full rounded-md" />,
});

export type { LineageGraphCanvasProps as LineageGraphProps };

export function LineageGraph(props: LineageGraphCanvasProps) {
  return <Canvas {...props} />;
}
