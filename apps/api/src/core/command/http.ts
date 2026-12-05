// Generated routes (SDD §12.2): POST /api/cmd/:name, GET|POST /api/q/:name. No hand-written routes.
import { type Request, type RequestHandler, Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';

import { resolveOrgContext } from '../authz/orgContext.js';
import { AppError } from '../errors/AppError.js';
import { maybeSweep } from '../idempotency/idempotency.js';

import { getCommand, getQuery } from './registry.js';
import { runCommand, runQuery } from './runner.js';

import type { AnyCommandDef, AnyQueryDef, Ctx, CtxUser, Locale, UserCtx } from './types.js';

const IdempotencyKey = z.uuid();
const LOCALES = new Set<string>(['en', 'hi', 'mr']);

export function sessionUser(req: Request): CtxUser {
  const u = req.ctx.user;
  if (!u) throw new AppError('E_UNAUTHENTICATED');
  return { id: u.id, name: u.name, locale: (LOCALES.has(u.locale) ? u.locale : 'en') as Locale };
}

export const requireSession: RequestHandler = (req, _res, next) => {
  sessionUser(req);
  next();
};

export async function buildCtx(
  req: Request,
  def: AnyCommandDef | AnyQueryDef,
): Promise<Ctx | UserCtx> {
  const user = sessionUser(req);
  const base = { requestId: req.ctx.requestId, user, via: 'UI' as const };
  if ((def.scope ?? 'ORG') === 'USER') {
    return { ...base, orgId: null, roles: [], isSandbox: false };
  }
  const org = await resolveOrgContext(user.id, req.get('x-org-id'));
  return { ...base, ...org };
}

function routeName(req: Request): string {
  const { name } = req.params;
  return typeof name === 'string' ? name : '';
}

export function commandRouter(): Router {
  const router = Router();

  // Commands: 60/min per user (SDD §17). Runs after the session check, so the key is the user.
  const commandLimiter = rateLimit({
    windowMs: 60_000,
    limit: 60,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => `user:${req.ctx.user?.id ?? 'anonymous'}`,
    handler: (_req, _res, next) => {
      next(new AppError('E_RATE_LIMITED'));
    },
  });

  router.post('/api/cmd/:name', requireSession, commandLimiter, async (req, res) => {
    maybeSweep();
    const def = getCommand(routeName(req));
    if (!def) throw new AppError('E_NOT_FOUND', { message: 'Unknown command.' });

    const header = req.get('idempotency-key');
    const needsKey = def.tier === 'WRITE' || def.tier === 'RESERVED';
    if (needsKey && header === undefined) {
      throw new AppError('E_VALIDATION', {
        message: 'An Idempotency-Key header is required.',
        field: 'Idempotency-Key',
      });
    }
    if (header !== undefined && !IdempotencyKey.safeParse(header).success) {
      throw new AppError('E_VALIDATION', {
        message: 'Idempotency-Key must be a UUID.',
        field: 'Idempotency-Key',
      });
    }

    const ctx = await buildCtx(req, def);
    const result = await runCommand(
      def.name,
      req.body,
      ctx,
      header ? { idempotencyKey: header } : {},
    );
    res.json(result);
  });

  const handleQuery: RequestHandler = async (req, res) => {
    const def = getQuery(routeName(req));
    if (!def) throw new AppError('E_NOT_FOUND', { message: 'Unknown query.' });
    const ctx = await buildCtx(req, def);
    // GET: input from the query string (schemas use z.coerce for numbers); POST: JSON body.
    const input: unknown = req.method === 'GET' ? { ...req.query } : req.body;
    res.json(await runQuery(def.name, input ?? {}, ctx));
  };

  router.get('/api/q/:name', requireSession, handleQuery);
  router.post('/api/q/:name', requireSession, handleQuery);

  return router;
}
