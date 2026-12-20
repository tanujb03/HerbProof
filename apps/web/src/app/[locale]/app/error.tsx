'use client';

// App error boundary (screen 31): keeps the shell, shows the code and a retry.
import { ErrorState } from '@/components/states/ErrorState';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string; code?: string };
  reset: () => void;
}) {
  const code =
    typeof error.code === 'string' && error.code.startsWith('E_') ? error.code : 'E_INTERNAL';
  return <ErrorState code={code} onRetry={reset} />;
}
