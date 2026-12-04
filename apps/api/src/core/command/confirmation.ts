// R14: Copilot WRITEs need a single-use HMAC confirmation token (SDD §15.6).
// P75 implements verification; until then every Copilot WRITE is refused (fail closed).
import { AppError } from '../errors/AppError.js';

import type { AnyCommandDef, Ctx, UserCtx } from './types.js';

export function verify(ctx: Ctx | UserCtx, _def: AnyCommandDef, _input: unknown): Promise<void> {
  if (!ctx.copilot?.confirmToken) {
    return Promise.reject(new AppError('E_CONFIRMATION_REQUIRED'));
  }
  return Promise.reject(
    new AppError('E_CONFIRMATION_INVALID', { message: 'Confirmation tokens are not enabled yet.' }),
  );
}
