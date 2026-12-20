import { describe, expect, it } from 'vitest';

import { ApiError } from './client';
import { shouldRetry } from './retry';

describe('shouldRetry', () => {
  it('never retries a 4xx answer; retries network and 5xx once', () => {
    expect(shouldRetry(0, new ApiError('E_FORBIDDEN', 'no', 403))).toBe(false);
    expect(shouldRetry(0, new ApiError('E_NOT_FOUND', 'no', 404))).toBe(false);
    expect(shouldRetry(0, new ApiError('E_NETWORK', 'down', null))).toBe(true);
    expect(shouldRetry(0, new ApiError('E_INTERNAL', 'oops', 500))).toBe(true);
    expect(shouldRetry(1, new ApiError('E_INTERNAL', 'oops', 500))).toBe(false);
  });
});
