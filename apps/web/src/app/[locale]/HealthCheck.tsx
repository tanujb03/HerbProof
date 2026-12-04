'use client';

// TEMPORARY (P04): proves the same-origin /api rewrite reaches the API.
import { useQuery } from '@tanstack/react-query';

export function HealthCheck() {
  const health = useQuery({
    queryKey: ['scaffold', 'health'],
    queryFn: async (): Promise<unknown> => {
      const res = await fetch('/api/health');
      return res.json();
    },
  });

  if (health.isPending) return <p>…</p>;
  if (health.isError) return <pre>{String(health.error)}</pre>;
  return <pre data-testid="health-json">{JSON.stringify(health.data)}</pre>;
}
