import { env } from '../../config/env.js';

import { postgresBlobStorage } from './postgresBlobStorage.js';
import { s3Storage } from './s3Storage.js';

import type { Tx } from '../../db/tx.js';
import type { Db } from '../command/types.js';
import type { StoragePort } from './StoragePort.js';

/** The configured adapter; pass the command's transaction so files commit with their rows. */
export function storageFor(db: Db | Tx): StoragePort {
  return env.STORAGE_DRIVER === 's3' ? s3Storage() : postgresBlobStorage(db);
}

export type { StoragePort, StoredFile } from './StoragePort.js';
