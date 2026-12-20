'use client';

// Picks the system state for a query (screen 31): loading → the caller's shape-matched skeleton;
// the API asleep → the cold-start card; 403 → Forbidden; 404 → NotFound; any other error → Error with
// retry. Pages wrap each data view in it, so the same rules apply everywhere.

import { ColdStart } from './ColdStart';
import { ErrorState } from './ErrorState';
import { ForbiddenState } from './ForbiddenState';
import { NotFoundState } from './NotFoundState';
import { useWaking } from './waking';

import type { ApiError } from '@/lib/api/client';
import type { ReactNode } from 'react';

export interface QueryLike {
  isPending: boolean;
  error: ApiError | null;
  refetch: () => unknown;
}

export function QueryBoundary({
  query,
  skeleton,
  children,
}: {
  query: QueryLike;
  skeleton: ReactNode;
  children: ReactNode;
}) {
  const { waking } = useWaking();
  if (query.error) {
    const code = query.error.code;
    if (waking || code === 'E_NETWORK') return <ColdStart />;
    if (code === 'E_FORBIDDEN') return <ForbiddenState />;
    if (code === 'E_NOT_FOUND') return <NotFoundState />;
    return <ErrorState code={code} onRetry={() => void query.refetch()} />;
  }
  if (query.isPending) return waking ? <ColdStart /> : <>{skeleton}</>;
  return <>{children}</>;
}
