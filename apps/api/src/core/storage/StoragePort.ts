// File storage behind one interface (SDD §7 Files): Postgres blobs by default, S3 as a swap-in.
export interface StoredFile {
  bytes: Uint8Array;
  mime: string;
}

export interface StoragePort {
  put(key: string, bytes: Uint8Array, mime: string): Promise<void>;
  get(key: string): Promise<StoredFile>;
  delete(key: string): Promise<void>;
}
