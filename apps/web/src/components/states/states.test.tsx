import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';
import { apiEvents } from '@/lib/api/events';
import { renderIntl } from '@/test/intl';

import { mmss } from './ColdStart';
import { QueryBoundary } from './QueryBoundary';
import { WakingProvider, nextDelay, useWaking } from './waking';

import type { ReactNode } from 'react';

vi.mock('@/lib/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

const withClient = (ui: ReactNode) => (
  <QueryClientProvider client={new QueryClient()}>
    <WakingProvider>{ui}</WakingProvider>
  </QueryClientProvider>
);
const q = (error: ApiError | null, isPending = false) => ({ error, isPending, refetch: vi.fn() });

describe('QueryBoundary', () => {
  it('skeleton while loading, children when done', () => {
    const { rerender } = renderIntl(
      withClient(
        <QueryBoundary query={q(null, true)} skeleton={<p>skeleton</p>}>
          data
        </QueryBoundary>,
      ),
    );
    expect(screen.getByText('skeleton')).toBeInTheDocument();
    rerender(
      withClient(
        <QueryBoundary query={q(null)} skeleton={<p>skeleton</p>}>
          data
        </QueryBoundary>,
      ),
    );
    expect(screen.getByText('data')).toBeInTheDocument();
  });

  it.each([
    ['E_FORBIDDEN', 403, 'You don’t have access to this.'],
    ['E_NOT_FOUND', 404, 'This specimen wandered off.'],
    ['E_NETWORK', null, 'Waking the server. Free tier, about a minute. Worth it.'],
    ['E_CONFLICT_VERSION', 409, 'Someone else changed this record. Reload and try again.'],
  ] as const)('%s → the matching state', (code, status, text) => {
    renderIntl(
      withClient(
        <QueryBoundary query={q(new ApiError(code, 'x', status))} skeleton={null}>
          data
        </QueryBoundary>,
      ),
    );
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('an unknown error shows its code and a retry that refetches', () => {
    const query = q(new ApiError('E_INTERNAL', 'x', 500));
    renderIntl(
      withClient(
        <QueryBoundary query={query} skeleton={null}>
          data
        </QueryBoundary>,
      ),
    );
    expect(screen.getByText('E_INTERNAL')).toBeInTheDocument();
    act(() => {
      screen.getByRole('button', { name: 'Try again' }).click();
    });
    expect(query.refetch).toHaveBeenCalledOnce();
  });
});

describe('cold start', () => {
  it('formats the timer and jitters the poll around 3 s', () => {
    expect(mmss(23_400)).toBe('00:23');
    expect(mmss(83_000)).toBe('01:23');
    expect(nextDelay(() => 0)).toBe(2400);
    expect(nextDelay(() => 1)).toBe(3600);
  });

  describe('WakingProvider', () => {
    const fetchMock = vi.fn<typeof fetch>();
    beforeEach(() => {
      vi.useFakeTimers();
      vi.stubGlobal('fetch', fetchMock);
    });
    afterEach(() => {
      vi.useRealTimers();
      vi.unstubAllGlobals();
      fetchMock.mockReset();
    });

    function Probe() {
      const { waking } = useWaking();
      return <p>{waking ? 'waking' : 'awake'}</p>;
    }

    it('apiCold → polls /api/ready until 200, then dismisses', async () => {
      fetchMock
        .mockResolvedValueOnce(new Response('', { status: 503 }))
        .mockResolvedValueOnce(new Response('{"ok":true}', { status: 200 }));
      renderIntl(withClient(<Probe />));
      expect(screen.getByText('awake')).toBeInTheDocument();
      act(() => {
        apiEvents.emit('apiCold', { status: 503 });
      });
      expect(screen.getByText('waking')).toBeInTheDocument();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(3700);
      });
      expect(fetchMock).toHaveBeenCalledWith('/api/ready', { cache: 'no-store' });
      expect(screen.getByText('waking')).toBeInTheDocument();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(3700);
      });
      expect(screen.getByText('awake')).toBeInTheDocument();
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });
});
