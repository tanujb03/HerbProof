// Evidence files (SDD §9.2 evidence, §17 Files).
import { z } from 'zod';

import { EvidenceLink } from '../enums.js';

export const EVIDENCE_MAX_BYTES = 5 * 1024 * 1024;
export const EVIDENCE_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
] as const;
export const SANDBOX_EVIDENCE_LIMIT = 50;

export const EvidenceUploadFields = z.object({
  linkedType: z.enum(EvidenceLink),
  linkedId: z.uuid(),
});
export const EvidenceSupersedeFields = z.object({ supersedesId: z.uuid() });

export const EvidenceDTO = z.object({
  id: z.uuid(),
  orgId: z.uuid(),
  linkedType: z.enum(EvidenceLink),
  linkedId: z.uuid(),
  fileName: z.string(),
  mime: z.enum(EVIDENCE_MIME_TYPES),
  sizeBytes: z.number().int(),
  sha256: z.string(),
  uploadedBy: z.uuid(),
  createdAt: z.string(),
  supersedesId: z.uuid().nullable(),
});
export type EvidenceDTO = z.infer<typeof EvidenceDTO>;

/** evidence.list (screens 08, 09): the caller's own org's files on one record, newest first. */
export const EvidenceListInput = EvidenceUploadFields;
export const EvidenceListOutput = z.object({
  items: z.array(
    EvidenceDTO.extend({
      uploaderName: z.string(),
      /** A newer file replaced this one (evidence.supersede). */
      superseded: z.boolean(),
    }),
  ),
});

/** Storage usage for the settings screen (bytes are well below 2^53). */
export const StorageUsageDTO = z.object({
  /** Which quota applies: the org's own, or the pool all sandbox orgs share. */
  pool: z.enum(['ORG', 'SANDBOX']),
  poolUsedBytes: z.number().int(),
  poolLimitBytes: z.number().int(),
  /** This org's own files (equals poolUsedBytes unless the pool is shared). */
  orgFilesBytes: z.number().int(),
  globalUsedBytes: z.number().int(),
  globalLimitBytes: z.number().int(),
});
export type StorageUsageDTO = z.infer<typeof StorageUsageDTO>;
