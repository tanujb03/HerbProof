// S3-compatible swap-in (STORAGE_DRIVER=s3). Not built: evidence volume is tiny and Postgres keeps
// files transactional with their rows (SDD §7, D4). Fails loudly instead of silently dropping files.
import { AppError } from '../errors/AppError.js';

import type { StoragePort } from './StoragePort.js';

export function s3Storage(): StoragePort {
  const notConfigured = (): Promise<never> =>
    Promise.reject(
      new AppError('E_INTERNAL', {
        message: 'S3 storage is not implemented; use STORAGE_DRIVER=postgres.',
      }),
    );
  return { put: notConfigured, get: notConfigured, delete: notConfigured };
}
