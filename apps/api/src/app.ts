// Express app. The middleware order is load-bearing (apps/api/CLAUDE.md, SDD §6.3).
import { toNodeHandler } from 'better-auth/node';
import express, { type Express } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { v7 as uuidv7 } from 'uuid';

import { auth } from './auth/betterAuth.js';
import { sessionMiddleware } from './auth/session.js';
import { env } from './config/env.js';
import { copilotKitMount } from './copilot/spike/runtime.js';
import { commandRouter } from './core/command/http.js';
import { AppError } from './core/errors/AppError.js';
import { errorHandler } from './core/errors/errorHandler.js';
import { logger } from './core/logger.js';
import { originCheck } from './core/originCheck.js';
import { evidenceRouter } from './routes/evidence.js';
import { healthRouter } from './routes/health.js';
import { publicRouter } from './routes/public.js';
import { sandboxRouter } from './routes/sandbox.js';
import './modules/index.js';

export function createApp(): Express {
  const app = express();

  // 1. Behind exactly one proxy (Vercel rewrite → Render), so req.ip is the client IP for rate limits.
  app.set('trust proxy', 1);

  // 2. Request logging + a uuidv7 request id on every request, echoed so clients and logs can correlate.
  app.use(
    pinoHttp({
      logger,
      genReqId: (_req, res) => {
        const id = uuidv7();
        res.setHeader('X-Request-Id', id);
        return id;
      },
    }),
  );

  // 3. Security headers (SDD §17). CSP is finalised in P95; COEP off until then.
  app.use(helmet({ crossOriginEmbedderPolicy: false }));

  // 3a. CSRF: every mutating request (auth included) must carry Origin = APP_ORIGIN (SDD §17).
  app.use(originCheck(env.APP_ORIGIN));

  // 3b. Brute-force guard: 5 sign-in attempts/min/IP (SDD §17). Must run before the auth handler.
  app.use(
    '/api/auth/sign-in',
    rateLimit({
      windowMs: 60_000,
      limit: 5,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req, _res, next) => {
        next(new AppError('E_RATE_LIMITED'));
      },
    }),
  );

  // 4. Better Auth reads the raw request stream, so it mounts BEFORE express.json() (SDD §7).
  app.all('/api/auth/*splat', toNodeHandler(auth));

  // 5. CopilotKit runtime (P14 spike): needs the raw body stream, so it also precedes express.json().
  app.all(['/api/copilotkit', '/api/copilotkit/*splat'], copilotKitMount);

  // 5b. JSON bodies, capped at 1 MB (files go through multipart uploads, not JSON).
  app.use(express.json({ limit: '1mb' }));

  // 6. Global rate limit: 300 requests/min/IP (SDD §17), answered in the standard error shape.
  app.use(
    rateLimit({
      windowMs: 60_000,
      limit: 300,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req, _res, next) => {
        next(new AppError('E_RATE_LIMITED'));
      },
    }),
  );

  // 6a. Session → req.ctx (user or null). The org context joins it in P12.
  app.use(sessionMiddleware);

  // 6b. Sandbox "Enter as": an auth exception that must answer before the generated routes.
  app.use(sandboxRouter());

  // 7. Generated command/query routes (the only API surface besides the listed exceptions).
  app.use(commandRouter());

  // 7a. Evidence upload/download (multipart in, binary out); rules live in registry commands.
  app.use(evidenceRouter());

  // 7b. Health/readiness are infrastructure routes, allowed outside the command registry.
  app.use(healthRouter);

  // 8. Public, session-free routes with whitelisted fields (/api/public/*).
  app.use(publicRouter);

  // 8. Anything unmatched is a 404 in the standard error shape.
  app.use((_req, _res, next) => {
    next(new AppError('E_NOT_FOUND'));
  });

  // 9. Error handler last: maps every error to { ok:false, error }.
  app.use(errorHandler);

  return app;
}
