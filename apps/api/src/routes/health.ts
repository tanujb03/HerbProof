import { Router } from 'express';

export const healthRouter: Router = Router();

// Liveness: the process is up. Never touches the DB (SDD §19).
healthRouter.get('/api/health', (_req, res) => {
  res.json({ ok: true, uptime: process.uptime() });
});

// P03: GET /api/ready → DB ping (readiness) is added here.
