// Evidence helpers: content sniffing, name hygiene, link permissions.
import { EVIDENCE_MAX_BYTES, type EvidenceDTO } from '@herbproof/shared';

import { canSeeLot } from '../../core/authz/policies.js';
import { AppError } from '../../core/errors/AppError.js';

import type { Ctx, Db } from '../../core/command/types.js';
import type { Tx } from '../../db/tx.js';

type Mime = EvidenceDTO['mime'];

const startsWith = (b: Uint8Array, sig: number[], offset = 0) =>
  sig.every((v, i) => b[offset + i] === v);

/** Decide the type from the bytes, never from the client's name or header (SDD §17). */
export function sniffMime(bytes: Uint8Array): Mime | null {
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46])) return 'application/pdf'; // %PDF
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  // RIFF....WEBP
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8))
    return 'image/webp';
  return null;
}

/** Validate size and type; returns the sniffed MIME. */
export function assertAcceptableFile(bytes: Uint8Array): Mime {
  if (bytes.byteLength === 0)
    throw new AppError('E_VALIDATION', { message: 'The file is empty.', field: 'file' });
  if (bytes.byteLength > EVIDENCE_MAX_BYTES) {
    throw new AppError('E_VALIDATION', { message: 'Files are limited to 5 MB.', field: 'file' });
  }
  const mime = sniffMime(bytes);
  if (!mime) {
    throw new AppError('E_VALIDATION', {
      message: 'Only PDF, PNG, JPEG or WebP files are accepted.',
      field: 'file',
    });
  }
  return mime;
}

/** A safe display name: no path, no control characters, ≤ 120 chars. */
export function cleanFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? '';
  // Drop control characters (code < 32 or 127) and double quotes.
  let kept = '';
  for (const ch of base) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 32 && code !== 127 && ch !== '"') kept += ch;
  }
  const cleaned = kept.trim().slice(0, 120);
  return cleaned || 'file';
}

const forbidden = () =>
  new AppError('E_NOT_FOUND', { message: 'The record to attach to was not found.' });

/** May the active org attach evidence to (and read evidence of) this record? */
export async function canAccessLinked(
  db: Db | Tx,
  ctx: Ctx,
  type: EvidenceDTO['linkedType'],
  id: string,
): Promise<boolean> {
  const org = ctx.orgId;
  switch (type) {
    case 'LOT': {
      const lot = await db.lot.findUnique({
        where: { id },
        select: { status: true, originOrgId: true },
      });
      if (!lot) return false;
      return lot.status === 'DRAFT' ? lot.originOrgId === org : canSeeLot(db, ctx, id);
    }
    case 'SITE':
      return (await db.site.findUnique({ where: { id }, select: { orgId: true } }))?.orgId === org;
    case 'TRANSFER': {
      const t = await db.transfer.findUnique({
        where: { id },
        select: { fromOrgId: true, toOrgId: true },
      });
      return t !== null && (t.fromOrgId === org || t.toOrgId === org);
    }
    case 'SAMPLE': {
      const s = await db.sample.findUnique({ where: { id }, select: { lotId: true } });
      return s !== null && canSeeLot(db, ctx, s.lotId);
    }
    case 'TEST_ORDER': {
      const o = await db.testOrder.findUnique({
        where: { id },
        select: { requestingOrgId: true, labOrgId: true },
      });
      return o !== null && (o.requestingOrgId === org || o.labOrgId === org);
    }
    case 'RESULT_SET': {
      const r = await db.resultSet.findUnique({
        where: { id },
        select: { testOrder: { select: { requestingOrgId: true, labOrgId: true } } },
      });
      return r !== null && (r.testOrder.requestingOrgId === org || r.testOrder.labOrgId === org);
    }
    case 'QA_REVIEW':
      return (
        (await db.qaReview.findUnique({ where: { id }, select: { orgId: true } }))?.orgId === org
      );
  }
}

export async function assertCanLink(
  db: Db | Tx,
  ctx: Ctx,
  type: EvidenceDTO['linkedType'],
  id: string,
): Promise<void> {
  // R15: attaching is a write to the record. Seeing another org's lot (a transfer party, an
  // investigation flag) is not enough: only the org that holds the lot may add to its evidence.
  if (type === 'LOT' || type === 'SAMPLE') {
    const lotId =
      type === 'LOT'
        ? id
        : (await db.sample.findUnique({ where: { id }, select: { lotId: true } }))?.lotId;
    const lot = lotId
      ? await db.lot.findUnique({ where: { id: lotId }, select: { holderOrgId: true } })
      : null;
    if (lot?.holderOrgId !== ctx.orgId) throw forbidden();
    return;
  }
  if (!(await canAccessLinked(db, ctx, type, id))) throw forbidden();
}

export function toEvidenceDTO(e: {
  id: string;
  orgId: string;
  linkedType: EvidenceDTO['linkedType'];
  linkedId: string;
  fileName: string;
  mime: string;
  sizeBytes: number;
  sha256: string;
  uploadedBy: string;
  createdAt: Date;
  supersedesId: string | null;
}): EvidenceDTO {
  return {
    id: e.id,
    orgId: e.orgId,
    linkedType: e.linkedType,
    linkedId: e.linkedId,
    fileName: e.fileName,
    mime: e.mime as Mime,
    sizeBytes: e.sizeBytes,
    sha256: e.sha256,
    uploadedBy: e.uploadedBy,
    createdAt: e.createdAt.toISOString(),
    supersedesId: e.supersedesId,
  };
}
