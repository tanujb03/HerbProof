// Query retry policy (SDD §18 "one retry", P56): an answer from the API with a 4xx code is final
// (forbidden, not found, validation) — retrying can't change it. Network failures and 5xx get one retry;
// a sleeping API is then handled by the cold-start poller, which refetches failed queries on wake.
import { ApiError } from './client';

export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1) return false;
  if (
    error instanceof ApiError &&
    error.status !== null &&
    error.status >= 400 &&
    error.status < 500
  )
    return false;
  return true;
}
