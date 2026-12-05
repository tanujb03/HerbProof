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
