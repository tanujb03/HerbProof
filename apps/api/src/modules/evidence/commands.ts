// Evidence commands (SDD §9.2, §17 Files). Reached through POST /api/evidence (multipart), which
// collects the file and runs these through the registry. Never Copilot tools: uploads are human.
import { createHash } from 'node:crypto';

import { z } from 'zod';

import {
  EvidenceDTO,
  EvidenceSupersedeFields,
  EvidenceUploadFields,
  SANDBOX_EVIDENCE_LIMIT,
} from '@herbproof/shared';

import { newId } from '../../core/clock.js';
import { defineCommand } from '../../core/command/defineCommand.js';
import { AppError } from '../../core/errors/AppError.js';
import { reserveStorage } from '../../core/storage/budget.js';
import { storageFor } from '../../core/storage/index.js';

import { assertAcceptableFile, assertCanLink, cleanFileName, toEvidenceDTO } from './service.js';

import type { Ctx } from '../../core/command/types.js';
import type { Tx } from '../../db/tx.js';

const FileFields = z.object({
  fileName: z.string().max(500),
  bytes: z.instanceof(Uint8Array),
});

async function assertSandboxRoom(tx: Tx, ctx: Ctx): Promise<void> {
  if (!ctx.isSandbox) return;
  const count = await tx.evidence.count({ where: { orgId: ctx.orgId } });
  if (count >= SANDBOX_EVIDENCE_LIMIT) {
    throw new AppError('E_RATE_LIMITED', {
      message: 'Sandbox evidence limit reached. Reset the sandbox to clear it.',
    });
  }
}

async function store(
  tx: Tx,
  ctx: Ctx,
  link: { linkedType: EvidenceDTO['linkedType']; linkedId: string },
  file: { fileName: string; bytes: Uint8Array },
  supersedesId: string | null,
) {
  const mime = assertAcceptableFile(file.bytes);
  await assertSandboxRoom(tx, ctx);
  // Budget first (row-locked counters), so a refused upload never writes a blob.
  await reserveStorage(tx, ctx, file.bytes.byteLength);
  const storageKey = `evidence/${newId()}`;
  // Same transaction: the blob, the row and the audit event commit or roll back together.
  await storageFor(tx).put(storageKey, file.bytes, mime);
  const row = await tx.evidence.create({
    data: {
      id: newId(),
      orgId: ctx.orgId,
      linkedType: link.linkedType,
      linkedId: link.linkedId,
      storageKey,
      fileName: cleanFileName(file.fileName),
      mime,
      sizeBytes: file.bytes.byteLength,
      sha256: createHash('sha256').update(file.bytes).digest('hex'),
      uploadedBy: ctx.user.id,
      supersedesId,
    },
  });
  return toEvidenceDTO(row);
}

export const evidenceUpload = defineCommand({
  name: 'evidence.upload',
  tier: 'WRITE',
  roles: 'ANY_MEMBER',
  input: EvidenceUploadFields.extend(FileFields.shape),
  output: EvidenceDTO,
  describe: {
    en: 'Attach a file (PDF, PNG, JPEG, WebP; up to 5 MB) to a record',
    hi: 'किसी रिकॉर्ड से फ़ाइल जोड़ें (PDF, PNG, JPEG, WebP; 5 MB तक)',
    mr: 'नोंदीला फाइल जोडा (PDF, PNG, JPEG, WebP; 5 MB पर्यंत)',
  },
  handler: async (ctx, input, tx) => {
    await assertCanLink(tx, ctx, input.linkedType, input.linkedId);
    return store(tx, ctx, input, input, null);
  },
  audit: (_input, out) => [{ entityType: 'EVIDENCE', entityId: out.id, after: out }],
  copilot: { expose: false },
});

export const evidenceSupersede = defineCommand({
  name: 'evidence.supersede',
  tier: 'WRITE',
  roles: 'ANY_MEMBER',
  input: EvidenceSupersedeFields.extend(FileFields.shape),
  output: EvidenceDTO,
  describe: {
    en: 'Replace a file with a newer version (the old one is kept)',
    hi: 'फ़ाइल को नए संस्करण से बदलें (पुरानी फ़ाइल रखी जाती है)',
    mr: 'फाइल नव्या आवृत्तीने बदला (जुनी फाइल ठेवली जाते)',
  },
  handler: async (ctx, input, tx) => {
    const old = await tx.evidence.findUnique({ where: { id: input.supersedesId } });
    if (old?.orgId !== ctx.orgId) throw new AppError('E_NOT_FOUND', { message: 'File not found.' });
    const newer = await tx.evidence.findFirst({
      where: { supersedesId: old.id },
      select: { id: true },
    });
    if (newer)
      throw new AppError('E_CONFLICT_VERSION', { message: 'This file was already replaced.' });
    await assertCanLink(tx, ctx, old.linkedType, old.linkedId);
    return store(tx, ctx, { linkedType: old.linkedType, linkedId: old.linkedId }, input, old.id);
  },
  audit: (_input, out) => [{ entityType: 'EVIDENCE', entityId: out.id, after: out }],
  copilot: { expose: false },
});
