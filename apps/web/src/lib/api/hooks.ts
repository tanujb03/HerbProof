'use client';

// Generic TanStack wrappers (P54). Feature hooks (`features/*/hooks.ts`) call these with their own
// invalidation lists. A successful command: emit on the command bus, invalidate, rotate the key.
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type UseQueryOptions,
} from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';
import { v7 as uuidv7 } from 'uuid';

import { commandBus } from '@/lib/commandBus';

import { apiCommand, apiQuery, type ApiError, type CommandResult } from './client';
import { keyOf } from './queryKeys';

import type { CommandName, Commands, QueryName, Queries } from './registry';

/** Query families a command makes stale; '*' = everything (sandbox reset). */
export type Invalidation = readonly QueryName[] | '*';

export function useApiQuery<N extends QueryName>(
  name: N,
  input: Queries[N]['input'],
  options: Omit<UseQueryOptions<Queries[N]['output'], ApiError>, 'queryKey' | 'queryFn'> = {},
) {
  return useQuery<Queries[N]['output'], ApiError>({
    queryKey: keyOf(name, input),
    queryFn: ({ signal }) => apiQuery(name, input, { signal }),
    ...options,
  });
}

/** One Idempotency-Key per form mount, reused on retry; `rotate()` after a success. */
export function useIdempotencyKey(): [string, () => void] {
  const [key, setKey] = useState(() => uuidv7());
  const rotate = useCallback(() => {
    setKey(uuidv7());
  }, []);
  return [key, rotate];
}

export function useCommand<N extends CommandName>(
  name: N,
  invalidates: Invalidation,
  options: {
    headers?: Record<string, string>;
    onSuccess?: (result: CommandResult<Commands[N]['output']>) => void;
  } = {},
) {
  const qc = useQueryClient();
  const [idempotencyKey, rotate] = useIdempotencyKey();
  const mutation = useMutation<
    CommandResult<Commands[N]['output']>,
    ApiError,
    Commands[N]['input']
  >({
    mutationFn: (input) => apiCommand(name, input, { idempotencyKey, headers: options.headers }),
    onSuccess: async (result) => {
      commandBus.emit({ name, receipt: result.receipt });
      await (invalidates === '*'
        ? qc.invalidateQueries()
        : Promise.all(invalidates.map((q) => qc.invalidateQueries({ queryKey: [q] }))));
      rotate();
      options.onSuccess?.(result);
    },
  });
  return { ...mutation, idempotencyKey };
}

/** Cursor-paged list query (`{ items, nextCursor }`): "Showing n" + Load more. */
export function useApiInfinite<
  N extends QueryName,
  Item = Queries[N]['output'] extends { items: (infer I)[] } ? I : never,
>(name: N, input: Queries[N]['input'], options: { enabled?: boolean } = {}) {
  const q = useInfiniteQuery<
    Queries[N]['output'],
    ApiError,
    InfiniteData<Queries[N]['output']>,
    ReturnType<typeof keyOf<N>>,
    string
  >({
    queryKey: keyOf(name, input),
    queryFn: ({ pageParam, signal }) =>
      apiQuery(name, { ...input, ...(pageParam && { cursor: pageParam }) }, { signal }),
    initialPageParam: '',
    getNextPageParam: (last) => (last as { nextCursor?: string | null }).nextCursor ?? undefined,
    enabled: options.enabled ?? true,
  });
  const items = useMemo(
    () => (q.data?.pages ?? []).flatMap((p) => (p as unknown as { items: Item[] }).items),
    [q.data],
  );
  return { ...q, items };
}
