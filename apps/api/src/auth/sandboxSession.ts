// Sandbox "Enter as" (SDD §14, P48): a SERVER-ONLY Better Auth endpoint that opens a normal session
// for a seeded sandbox user, without a password. Never on the HTTP router: only our
// /api/cmd/sandbox.switchUser route calls it, after checking the user is sandbox-only.
import { createAuthEndpoint } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import { z } from 'zod';

import type { BetterAuthPlugin } from 'better-auth';

export const sandboxSession = () =>
  ({
    id: 'herbproof-sandbox-session',
    endpoints: {
      sandboxCreateSession: createAuthEndpoint.serverOnly(
        { method: 'POST', body: z.object({ userId: z.uuid() }) },
        async (ctx) => {
          const user = await ctx.context.internalAdapter.findUserById(ctx.body.userId);
          if (!user) throw new Error('sandbox user not found');
          const session = await ctx.context.internalAdapter.createSession(user.id);
          await setSessionCookie(ctx, { session, user });
          return ctx.json({ userId: user.id });
        },
      ),
    },
  }) satisfies BetterAuthPlugin;
