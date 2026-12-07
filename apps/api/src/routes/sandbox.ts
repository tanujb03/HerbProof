// POST /api/cmd/sandbox.switchUser (SDD §14, P48): "Enter as" a seeded sandbox character. An auth
// exception to the registry (like sign-in): it runs before any session exists and is never a
// Copilot tool. Only when SANDBOX_ENABLED, only for users who belong to sandbox orgs only, and
// 20 per hour per IP.
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';

import { auth } from '../auth/betterAuth.js';
import { env } from '../config/env.js';
import { AppError } from '../core/errors/AppError.js';
import { assertSandboxOpen } from '../core/sandboxState.js';
import { prisma } from '../db/prisma.js';
import { ORGS, ROLE_CARDS, USERS } from '../modules/sandbox/ids.js';

const ROLE_KEYS = ROLE_CARDS.map((c) => c.key) as [string, ...string[]];

export function sandboxRouter(): Router {
  const router = Router();
  const limiter = rateLimit({
    windowMs: 60 * 60_000,
    limit: 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(
        new AppError('E_RATE_LIMITED', {
          message: 'Too many role switches. Try again in a while.',
        }),
      );
    },
  });

  router.post('/api/cmd/sandbox.switchUser', limiter, async (req, res) => {
    if (!env.SANDBOX_ENABLED) throw new AppError('E_NOT_FOUND');
    assertSandboxOpen(); // RESETTING → 503 E_SANDBOX_RESETTING with retryAfterS
    const { roleKey } = z.object({ roleKey: z.enum(ROLE_KEYS) }).parse(req.body);
    const card = ROLE_CARDS.find((c) => c.key === roleKey);
    if (!card) throw new AppError('E_NOT_FOUND');
    const user = USERS[card.user];
    // Never open a session for anyone who belongs to a real organisation.
    const memberships = await prisma.membership.findMany({
      where: { userId: user.id },
      select: { org: { select: { isSandbox: true } } },
    });
    if (memberships.length === 0 || memberships.some((m) => !m.org.isSandbox)) {
      throw new AppError('E_FORBIDDEN', {
        message: 'Only sandbox characters can be entered this way.',
      });
    }
    const { headers } = await auth.api.sandboxCreateSession({
      body: { userId: user.id },
      returnHeaders: true,
    });
    for (const cookie of headers.getSetCookie()) res.append('Set-Cookie', cookie);
    const org = ORGS[card.org];
    await prisma.auditEvent.create({
      data: {
        orgId: org.id,
        actorUserId: user.id,
        command: 'sandbox.switchUser',
        entityType: 'USER',
        entityId: user.id,
        after: { roleKey },
        via: 'UI',
        requestId: req.ctx.requestId,
      },
    });
    res.set('Cache-Control', 'no-store').json({
      ok: true,
      data: { roleKey, userId: user.id, name: user.name, orgId: org.id, orgName: org.name },
    });
  });

  return router;
}
