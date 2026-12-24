// Better Auth: email + password, sessions in Postgres (SDD §7 Auth row, §17, ADR-0008).
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { v7 as uuidv7 } from 'uuid';
import { z } from 'zod';

import { env } from '../config/env.js';
import { logger } from '../core/logger.js';
import { prisma } from '../db/prisma.js';

import { sandboxSession } from './sandboxSession.js';

/**
 * No paid email (SDD §17): the reset link goes to an in-app notification for the user in each org
 * they belong to, and to the server log outside production only (never in production logs).
 */
/** The reset URL is a credential: it is logged only outside production (dev has no mailbox). */
export function resetLogFields(
  nodeEnv: string,
  userId: string,
  url: string,
): { userId: string; resetUrl?: string } {
  return nodeEnv === 'production' ? { userId } : { userId, resetUrl: url };
}

async function deliverPasswordReset(user: { id: string; email: string }, url: string) {
  logger.info(resetLogFields(env.NODE_ENV, user.id, url), 'password reset requested');

  const memberships = await prisma.membership.findMany({
    where: { userId: user.id, status: 'ACTIVE' },
    select: { orgId: true },
  });
  if (memberships.length === 0) return;

  await prisma.notification.createMany({
    data: memberships.map((m) => ({
      id: uuidv7(),
      orgId: m.orgId,
      userId: user.id,
      type: 'PASSWORD_RESET',
      entityType: 'USER',
      entityId: user.id,
      payload: { url },
    })),
  });
}

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: 'postgresql' }),
  baseURL: env.BETTER_AUTH_URL,
  // Optional outside production (env.ts enforces it there); Better Auth uses a dev default otherwise.
  ...(env.BETTER_AUTH_SECRET ? { secret: env.BETTER_AUTH_SECRET } : {}),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 12,
    sendResetPassword: async ({ user, url }) => {
      await deliverPasswordReset(user, url);
    },
  },
  session: {
    cookieCache: { enabled: true, maxAge: 300 },
  },
  user: {
    additionalFields: {
      locale: {
        type: 'string',
        required: false,
        defaultValue: 'en',
        input: true,
        // Mirrors the DB CHECK, so bad input is a 400, not a constraint error.
        validator: { input: z.enum(['en', 'hi', 'mr']) },
      },
      voiceEnabled: { type: 'boolean', required: false, defaultValue: true, input: true },
    },
  },
  trustedOrigins: [env.APP_ORIGIN],
  plugins: [sandboxSession()],
  advanced: {
    // uuidv7 ids everywhere (SDD §9.1); the identity tables use uuid columns.
    database: { generateId: () => uuidv7() },
    defaultCookieAttributes: {
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      httpOnly: true,
    },
  },
});

export type Auth = typeof auth;
