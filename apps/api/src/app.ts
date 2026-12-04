// Express app. The middleware order is load-bearing (apps/api/CLAUDE.md, SDD §6.3).
import express, { type Express } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { v7 as uuidv7 } from 'uuid';

import { AppError } from './core/errors/AppError.js';
import { errorHandler } from './core/errors/errorHandler.js';
import { logger } from './core/logger.js';
import { healthRouter } from './routes/health.js';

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

  // 4. P11: Better Auth handler mounts HERE, before express.json()

  // 5. JSON bodies, capped at 1 MB (files go through multipart uploads, not JSON).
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

  // 7. Routes. Health/readiness are infrastructure routes, allowed outside the command registry.
  app.use(healthRouter);

  // 8. Anything unmatched is a 404 in the standard error shape.
  app.use((_req, _res, next) => {
    next(new AppError('E_NOT_FOUND'));
  });

  // 9. Error handler last: maps every error to { ok:false, error }.
  app.use(errorHandler);

  return app;
}
