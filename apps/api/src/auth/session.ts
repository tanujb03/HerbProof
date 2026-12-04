// Session → req.ctx (SDD §6.3 step 2). Org context is added by the command layer (P12).
import { fromNodeHeaders } from 'better-auth/node';

import { auth } from './betterAuth.js';

import type { RequestHandler } from 'express';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  locale: string;
  voiceEnabled: boolean;
}

export interface RequestCtx {
  requestId: string;
  user: SessionUser | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- Express augmentation
  namespace Express {
    interface Request {
      ctx: RequestCtx;
    }
  }
}

export const sessionMiddleware: RequestHandler = async (req, _res, next) => {
  try {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    const u = session?.user;
    req.ctx = {
      // pino-http's genReqId (app.ts) always returns a uuidv7 string.
      requestId: typeof req.id === 'string' ? req.id : JSON.stringify(req.id),
      user: u
        ? {
            id: u.id,
            email: u.email,
            name: u.name,
            locale: u.locale ?? 'en',
            voiceEnabled: u.voiceEnabled ?? true,
          }
        : null,
    };
    next();
  } catch (err) {
    next(err);
  }
};
