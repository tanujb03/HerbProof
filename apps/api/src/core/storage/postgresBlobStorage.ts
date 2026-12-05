// Default adapter: evidence_blob (bytea) in the same database, so a file and its evidence row
// commit or roll back together when given the command's transaction.
import { AppError } from '../errors/AppError.js';

import type { Tx } from '../../db/tx.js';
import type { Db } from '../command/types.js';
import type { StoragePort } from './StoragePort.js';

export function postgresBlobStorage(db: Db | Tx): StoragePort {
  return {
    async put(key, bytes, mime) {
      await db.evidenceBlob.create({ data: { storageKey: key, bytes: Buffer.from(bytes), mime } });
    },
    async get(key) {
      const row = await db.evidenceBlob.findUnique({ where: { storageKey: key } });
      if (!row) throw new AppError('E_NOT_FOUND', { message: 'File not found.' });
      return { bytes: row.bytes, mime: row.mime };
    },
    async delete(key) {
      await db.evidenceBlob.deleteMany({ where: { storageKey: key } });
    },
  };
}
