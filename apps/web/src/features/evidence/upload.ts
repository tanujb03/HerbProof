'use client';

// Evidence upload (screen 08; SDD §17 Files): POST /api/evidence as multipart. The JSON command map
// leaves evidence.upload out (MULTIPART_COMMANDS); this is its helper. Client-side limits mirror the
// server's (5 MB, JPEG/PNG/WebP/PDF); the server still sniffs and enforces them.
import { ApiError } from '@/lib/api/client';
import { getOrgId } from '@/lib/api/orgStore';
import { commandBus, type Receipt } from '@/lib/commandBus';
import { EVIDENCE_MAX_BYTES } from '@herbproof/shared';

import type { ErrorCode, EvidenceDTO } from '@herbproof/shared';

export const ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf';
const TYPES = new Set(ACCEPT.split(','));

export type FileProblem = 'tooLarge' | 'type';

export function checkFile(file: Pick<File, 'size' | 'type'>): FileProblem | null {
  if (file.size > EVIDENCE_MAX_BYTES) return 'tooLarge';
  if (!TYPES.has(file.type)) return 'type';
  return null;
}

export async function uploadEvidence(
  file: File,
  link: { linkedType: EvidenceDTO['linkedType']; linkedId: string } | { supersedesId: string },
  /** Reuse the same key to retry the same file; each new file choice is a new upload. */
  idempotencyKey: string = crypto.randomUUID(),
): Promise<EvidenceDTO> {
  const body = new FormData();
  if ('supersedesId' in link) body.append('supersedesId', link.supersedesId);
  else {
    body.append('linkedType', link.linkedType);
    body.append('linkedId', link.linkedId);
  }
  body.append('file', file, file.name);
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Idempotency-Key': idempotencyKey,
  };
  const org = getOrgId();
  if (org) headers['X-Org-Id'] = org;
  let res: Response;
  try {
    res = await fetch('/api/evidence', { method: 'POST', body, headers, credentials: 'include' });
  } catch (e) {
    throw new ApiError('E_NETWORK', e instanceof Error ? e.message : 'Network error', null);
  }
  const json = (await res.json().catch(() => null)) as {
    ok?: boolean;
    data?: EvidenceDTO;
    receipt?: Receipt;
    error?: { code: ErrorCode; message: string; field?: string };
  } | null;
  if (!json?.ok || !json.data) {
    const e = json?.error;
    throw new ApiError(
      e?.code ?? 'E_INTERNAL',
      e?.message ?? `HTTP ${String(res.status)}`,
      res.status,
      e?.field,
    );
  }
  if (json.receipt)
    commandBus.emit({
      name: 'supersedesId' in link ? 'evidence.supersede' : 'evidence.upload',
      receipt: json.receipt,
    });
  return json.data;
}
