'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

import { ResinWipeProvider } from '@/components/motion/ResinWipe';
import { WakingProvider } from '@/components/states/waking';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { shouldRetry } from '@/lib/api/retry';

// SDD §18: lists stay fresh for 30 s; one retry (never for a 4xx answer); no refetch storms on tab
// focus while developing.
function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: shouldRetry,
        refetchOnWindowFocus: process.env.NODE_ENV === 'production',
      },
    },
  });
}

export function Providers({ children }: { children: ReactNode }) {
  // One client per browser session (not per render), and never shared between server requests.
  const [queryClient] = useState(makeQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <WakingProvider>
        <TooltipProvider delayDuration={300}>
          <ResinWipeProvider>
            {children}
            <Toaster />
          </ResinWipeProvider>
        </TooltipProvider>
      </WakingProvider>
    </QueryClientProvider>
  );
}
