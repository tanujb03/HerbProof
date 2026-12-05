// Public routes (/api/public/*, an allowed exception to the registry): no session, whitelisted fields.
import { Router } from 'express';

import { PublicInviteOutput } from '@herbproof/shared';

import { AppError } from '../core/errors/AppError.js';
import { prisma } from '../db/prisma.js';
import { hashInviteToken } from '../modules/org/service.js';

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
