// CSRF (SDD §17): mutating requests must come from the app's own origin.
import { AppError } from './errors/AppError.js';

import type { RequestHandler } from 'express';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function originCheck(appOrigin: string): RequestHandler {
  const expected = new URL(appOrigin).origin;
  return (req, _res, next) => {
    if (SAFE_METHODS.has(req.method)) {
      next();
      return;
    }
    if (req.get('origin') !== expected) {
      next(new AppError('E_FORBIDDEN', { message: 'Cross-origin request rejected.' }));
      return;
    }
    next();
  };
}
