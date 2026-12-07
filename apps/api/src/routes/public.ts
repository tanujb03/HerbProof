// Public routes (/api/public/*, an allowed exception to the registry): no session, whitelisted fields.
import { Router } from 'express';

import {
  LiveLotDTO,
  PublicInviteOutput,
  SandboxRoleDTO,
  SandboxStatusDTO,
} from '@herbproof/shared';

import { env } from '../config/env.js';
import { AppError } from '../core/errors/AppError.js';
import { sandboxStatus } from '../core/sandboxState.js';
import { prisma } from '../db/prisma.js';
import { latestSandboxLot } from '../generated/prisma/sql/latestSandboxLot.js';
import { hashInviteToken } from '../modules/org/service.js';
import { buildPassport } from '../modules/passport/service.js';
import { normalizeSlug } from '../modules/passport/slug.js';
import { ORGS, ROLE_CARDS } from '../modules/sandbox/ids.js';

export const publicRouter: Router = Router();

// Invite preview for /invite/[token]: org, roles, inviter, email, expiry, status. 404 when unknown.
publicRouter.get('/api/public/invites/:token', async (req, res) => {
  const token = req.params.token;
  if (token.length < 20 || token.length > 100) throw new AppError('E_NOT_FOUND');
  const invite = await prisma.invite.findUnique({
    where: { tokenHash: hashInviteToken(token) },
    select: {
      roles: true,
      email: true,
      expiresAt: true,
      acceptedAt: true,
      org: { select: { name: true, kinds: true } },
      creator: { select: { name: true } },
    },
  });
  if (!invite) throw new AppError('E_NOT_FOUND', { message: 'Invite not found.' });

  const status = invite.acceptedAt
    ? 'ACCEPTED'
    : invite.expiresAt.getTime() <= Date.now()
      ? 'EXPIRED'
      : 'PENDING';
  const body = PublicInviteOutput.parse({
    orgName: invite.org.name,
    kinds: invite.org.kinds,
    roles: invite.roles,
    inviterName: invite.creator.name,
    email: invite.email,
    expiresAt: invite.expiresAt.toISOString(),
    status,
  });
  res.set('Cache-Control', 'no-store').json({ ok: true, data: body });
});

// Public passport /p/[slug] (SDD §12.7): the strict whitelist only. CDN may cache it for 60 s.
publicRouter.get('/api/public/passport/:slug', async (req, res) => {
  const slug = normalizeSlug(req.params.slug);
  const passport = slug
    ? await prisma.passport.findUnique({
        where: { slug },
        include: { org: { select: { name: true, isSandbox: true } } },
      })
    : null;
  if (!passport || passport.revokedAt !== null)
    throw new AppError('E_NOT_FOUND', { message: 'Passport not found.' });
  const body = await buildPassport(prisma, passport);
  res.set('Cache-Control', 'public, max-age=60, s-maxage=60').json({ ok: true, data: body });
});

// Landing "live lot": the latest sandbox event touching a lot. Cached 30 s in process; while the
// sandbox is being rebuilt the answer is { state: 'RESETTING', lot: null } (never cached).
let live: { at: number; body: unknown } | null = null;
publicRouter.get('/api/public/live-lot', async (_req, res) => {
  const { state } = sandboxStatus();
  if (state === 'RESETTING') {
    res
      .set('Cache-Control', 'no-store')
      .json({ ok: true, data: LiveLotDTO.parse({ state, lot: null }) });
    return;
  }
  if (!live || Date.now() - live.at > 30_000) {
    const [row] = await prisma.$queryRawTyped(latestSandboxLot());
    const statusLabel = row?.recalled_at
      ? 'RECALLED'
      : row?.flagged
        ? 'UNDER_INVESTIGATION'
        : (row?.status ?? '');
    live = {
      at: Date.now(),
      body: LiveLotDTO.parse({
        state,
        lot: row?.code ? { code: row.code, statusLabel, at: row.created_at.toISOString() } : null,
      }),
    };
  }
  res.set('Cache-Control', 'public, max-age=30, s-maxage=30').json({ ok: true, data: live.body });
});

// Sandbox rebuild state for /sandbox (READY / RESETTING / FAILED, last rebuild time).
publicRouter.get('/api/public/sandbox/status', (_req, res) => {
  if (!env.SANDBOX_ENABLED) throw new AppError('E_NOT_FOUND');
  res
    .set('Cache-Control', 'no-store')
    .json({ ok: true, data: SandboxStatusDTO.parse(sandboxStatus()) });
});

/** Tests only (and after a rebuild): forget the cached live lot. */
export function resetLiveLotCache(): void {
  live = null;
}

// Sandbox role cards for /sandbox (SDD §14, screen 02).
publicRouter.get('/api/public/sandbox/roles', (_req, res) => {
  if (!env.SANDBOX_ENABLED) throw new AppError('E_NOT_FOUND');
  const roles = ROLE_CARDS.map((c) =>
    SandboxRoleDTO.parse({
      key: c.key,
      label: c.label,
      orgName: ORGS[c.org].name,
      station: c.station,
      hint: c.hint,
      character: c.character,
    }),
  );
  res.set('Cache-Control', 'public, max-age=300').json({ ok: true, data: roles });
});
