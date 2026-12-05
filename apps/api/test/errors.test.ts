import { describe, expect, it } from 'vitest';

import { ERROR_CODES as SHARED } from '@herbproof/shared';

import { ERROR_CODES as API } from '../src/core/errors/codes.js';

// packages/shared/src/errors.ts mirrors the API's catalog for the web (apps/api/CLAUDE.md).
describe('error codes', () => {
  it('match between the API and @herbproof/shared', () => {
    expect([...SHARED].sort()).toEqual([...API].sort());
  });
});
