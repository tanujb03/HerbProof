// Evidence transport (P23; a prompt-mandated exception to "generated routes only"): multipart in,
// binary out. All rules live in the registry commands evidence.upload / evidence.supersede.
import busboy from 'busboy';
import { type Request, Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';

import { EVIDENCE_MAX_BYTES } from '@herbproof/shared';

import { resolveOrgContext } from '../core/authz/orgContext.js';
import { buildCtx, requireSession, sessionUser } from '../core/command/http.js';
import { getCommand } from '../core/command/registry.js';
import { runCommand } from '../core/command/runner.js';
import { AppError } from '../core/errors/AppError.js';
import { storageFor } from '../core/storage/index.js';
import { prisma } from '../db/prisma.js';
import { canAccessLinked } from '../modules/evidence/service.js';

import type { Ctx } from '../core/command/types.js';

/** Multipart framing overhead allowed on top of the file itself. */
const ENVELOPE_BYTES = 64 * 1024;
const tooLarge = () =>
  new AppError('E_VALIDATION', { message: 'Files are limited to 5 MB.', field: 'file' });

interface ParsedUpload {
  fields: Record<string, string>;
  file: { fileName: string; bytes: Uint8Array } | null;
}

/** Stream the body with busboy; never hold more than 5 MB of file in memory. */
function parseMultipart(req: Request): Promise<ParsedUpload> {
  return new Promise((resolve, reject) => {
    let bb: busboy.Busboy;
    try {
      bb = busboy({
        headers: req.headers,
        // One byte over the cap: busboy signals "limit" on reaching it, and an exactly-5 MB file is fine.
        // The command itself enforces size ≤ 5 MB.
        limits: {
          files: 1,
          fileSize: EVIDENCE_MAX_BYTES + 1,
          fields: 10,
          fieldSize: 1024,
          parts: 12,
        },
      });
    } catch {
      reject(new AppError('E_VALIDATION', { message: 'Expected a multipart/form-data upload.' }));
      return;
    }
    const fields: Record<string, string> = {};
    let file: ParsedUpload['file'] = null;
    let overLimit = false;

    bb.on('field', (name, value) => {
      fields[name] = value;
    });
    bb.on('file', (_name, stream, info) => {
      const chunks: Buffer[] = [];
      stream.on('data', (chunk: Buffer) => {
        if (!overLimit) chunks.push(chunk);
      });
      stream.on('limit', () => {
        // Past 5 MB: stop keeping bytes; the rest is drained and the upload rejected.
        overLimit = true;
        chunks.length = 0;
      });
      stream.on('end', () => {
        if (!overLimit) file = { fileName: info.filename ?? 'file', bytes: Buffer.concat(chunks) };
      });
    });
    bb.on('error', () => {
      reject(new AppError('E_VALIDATION', { message: 'The upload could not be read.' }));
    });
    bb.on('close', () => {
      if (overLimit) reject(tooLarge());
      else resolve({ fields, file });
    });
    req.pipe(bb);
  });
}

export function evidenceRouter(): Router {
  const router = Router();
  const limiter = rateLimit({
    windowMs: 60_000,
    limit: 60,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => `user:${req.ctx.user?.id ?? 'anonymous'}`,
    handler: (_req, _res, next) => {
      next(new AppError('E_RATE_LIMITED'));
    },
  });

  router.post('/api/evidence', requireSession, limiter, async (req, res) => {
    if (Number(req.get('content-length') ?? 0) > EVIDENCE_MAX_BYTES + ENVELOPE_BYTES) {
      req.resume(); // drain without buffering
      throw tooLarge();
    }
    const key = req.get('idempotency-key');
    if (!key || !z.uuid().safeParse(key).success) {
      req.resume();
      throw new AppError('E_VALIDATION', {
        message: 'An Idempotency-Key (UUID) is required.',
        field: 'Idempotency-Key',
      });
    }

    const { fields, file } = await parseMultipart(req);
    if (!file)
      throw new AppError('E_VALIDATION', {
        message: 'Attach one file in the "file" field.',
        field: 'file',
      });

    const name = fields.supersedesId ? 'evidence.supersede' : 'evidence.upload';
    const def = getCommand(name);
    if (!def) throw new AppError('E_INTERNAL');
    const ctx = await buildCtx(req, def);
    const input = fields.supersedesId
      ? { supersedesId: fields.supersedesId, fileName: file.fileName, bytes: file.bytes }
      : {
          linkedType: fields.linkedType,
          linkedId: fields.linkedId,
          fileName: file.fileName,
          bytes: file.bytes,
        };
    res.json(await runCommand(name, input, ctx, { idempotencyKey: key }));
  });

  router.get('/api/evidence/:id/download', requireSession, async (req, res) => {
    const user = sessionUser(req);
    // Browser links can't set headers, so the org may also come from ?org=.
    const orgHeader =
      req.get('x-org-id') ?? (typeof req.query.org === 'string' ? req.query.org : undefined);
    const org = await resolveOrgContext(user.id, orgHeader);
    const ctx: Ctx = { requestId: req.ctx.requestId, user, via: 'UI', ...org };

    const id = z.uuid().safeParse(req.params.id);
    if (!id.success) throw new AppError('E_NOT_FOUND');
    const ev = await prisma.evidence.findUnique({ where: { id: id.data } });
    if (!ev) throw new AppError('E_NOT_FOUND', { message: 'File not found.' });
    const allowed =
      ev.orgId === ctx.orgId || (await canAccessLinked(prisma, ctx, ev.linkedType, ev.linkedId));
    if (!allowed) throw new AppError('E_FORBIDDEN', { message: 'You cannot download this file.' });

    const stored = await storageFor(prisma).get(ev.storageKey);
    const ascii = ev.fileName.replace(/[^\x20-\x7e]/g, '_');
    res.set({
      'Content-Type': stored.mime,
      'Content-Length': String(stored.bytes.byteLength),
      'Content-Disposition': `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(ev.fileName)}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    });
    res.end(Buffer.from(stored.bytes));
  });

  return router;
}
