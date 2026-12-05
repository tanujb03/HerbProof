// SPIKE (P14): per-request user context for Copilot tools (tools have no ctx parameter).
import { AsyncLocalStorage } from 'node:async_hooks';

import type { UserCtx } from '../../core/command/types.js';

export const copilotContext = new AsyncLocalStorage<UserCtx>();

export function currentUserCtx(): UserCtx {
  const ctx = copilotContext.getStore();
  if (!ctx) throw new Error('Copilot tool called outside a request context');
  return ctx;
}
