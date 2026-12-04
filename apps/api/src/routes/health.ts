import { Router } from 'express';

import { prisma } from '../db/prisma.js';

export const healthRouter: Router = Router();

// Liveness: the process is up. Never touches the DB (SDD §19).
healthRouter.get('/api/health', (_req, res) => {
  res.json({ ok: true, uptime: process.uptime() });
});

// Readiness: the DB answers. 503 lets the platform (and the "waking server" UI) wait.
healthRouter.get('/api/ready', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true });
  } catch (err) {
    req.log.warn({ err }, 'readiness check failed');
    res.status(503).json({
      ok: false,
      error: { code: 'E_INTERNAL', message: 'The database is not reachable.' },
    });
  }
});
