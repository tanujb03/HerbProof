// R14: Copilot WRITEs need a single-use HMAC confirmation token (SDD §15.6, P75).
//
// token = base64url(HMAC_SHA256(secret, userId | stepId | sha256(canonicalJSON(input)) | expiresAt))
//         + '.' + expiresAt (ms since epoch)
//
// The token is minted by `POST /api/copilot/confirm/:stepId` (a normal signed-in request from the
// person, never from the model) and stored on the step row. The graph's execute node reads it from
// the row and hands it to the runner, which calls `verify`. So it never enters messages, model input,
// graph state or any client response, and neither the model nor text inside a record can produce one.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

import { env } from '../../config/env.js';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../errors/AppError.js';

import type { AnyCommandDef, Ctx, UserCtx } from './types.js';

/** How long a minted token is good for (SDD §15.6). */
export const CONFIRM_TTL_MS = 5 * 60_000;

const invalid = (message: string) => new AppError('E_CONFIRMATION_INVALID', { message });

/** JSON with object keys sorted at every depth; BigInt as a decimal string. Stable across runs. */
export function canonicalJSON(value: unknown): string {
  if (typeof value === 'bigint') return JSON.stringify(value.toString());
  if (value === undefined) return 'null';
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (Array.isArray(value)) return `[${value.map(canonicalJSON).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJSON(v)}`).join(',')}}`;
}

export const inputHash = (input: unknown): string =>
  createHash('sha256').update(canonicalJSON(input)).digest('hex');

function secret(): string {
  const s = env.COPILOT_CONFIRM_SECRET;
  // Fail closed: without a secret no token can be minted or accepted (env.ts requires it in prod).
  if (!s)
    throw new AppError('E_CONFIRMATION_INVALID', { message: 'Confirmations are not configured.' });
  return s;
}

function sign(userId: string, stepId: string, hash: string, expiresAt: number): string {
  return createHmac('sha256', secret())
    .update(`${userId}|${stepId}|${hash}|${String(expiresAt)}`)
    .digest('base64url');
}

/** A token for this user, step and exact input, valid for CONFIRM_TTL_MS. */
export function mint(
  userId: string,
  stepId: string,
  canonicalInput: unknown,
  now: number = Date.now(),
): string {
  const expiresAt = now + CONFIRM_TTL_MS;
  return `${sign(userId, stepId, inputHash(canonicalInput), expiresAt)}.${String(expiresAt)}`;
}

/** Checks a token against user, step, input and time; throws E_CONFIRMATION_INVALID. Pure. */
export function check(
  token: string,
  userId: string,
  stepId: string,
  input: unknown,
  now: number = Date.now(),
): void {
  const dot = token.lastIndexOf('.');
  const mac = token.slice(0, dot);
  const expiresAt = Number(token.slice(dot + 1));
  if (dot <= 0 || !Number.isSafeInteger(expiresAt)) throw invalid('Malformed confirmation.');
  const expected = Buffer.from(sign(userId, stepId, inputHash(input), expiresAt));
  const given = Buffer.from(mac);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    throw invalid('This confirmation does not match the action.');
  }
  if (now > expiresAt) throw invalid('This confirmation has expired. Confirm again.');
}

/**
 * The runner's gate for `via=COPILOT` WRITEs. Loads the step named by `ctx.copilot.stepId` and checks:
 * it belongs to this user (and org) and this command, is AWAITING_CONFIRM, and the token matches the
 * step, the user and the exact input, unexpired. Then it marks the step CONFIRMED in one conditional
 * update, so a token works once: a second use finds the step no longer AWAITING_CONFIRM.
 */
export async function verify(
  ctx: Ctx | UserCtx,
  def: AnyCommandDef,
  input: unknown,
): Promise<void> {
  const c = ctx.copilot;
  if (!c?.confirmToken) throw new AppError('E_CONFIRMATION_REQUIRED');
  const step = await prisma.copilotTaskStep.findUnique({
    where: { id: c.stepId },
    select: {
      id: true,
      taskId: true,
      command: true,
      status: true,
      task: { select: { userId: true, orgId: true } },
    },
  });
  if (
    !step ||
    step.taskId !== c.taskId ||
    step.task.userId !== ctx.user.id ||
    (ctx.orgId !== null && step.task.orgId !== ctx.orgId) ||
    step.command !== def.name
  ) {
    throw invalid('This confirmation belongs to another action.');
  }
  if (step.status !== 'AWAITING_CONFIRM') throw invalid('This confirmation was already used.');
  check(c.confirmToken, ctx.user.id, step.id, input);
  // Single use: only one caller can move AWAITING_CONFIRM → CONFIRMED.
  const claimed = await prisma.copilotTaskStep.updateMany({
    where: { id: step.id, status: 'AWAITING_CONFIRM' },
    data: { status: 'CONFIRMED', confirmToken: null },
  });
  if (claimed.count !== 1) throw invalid('This confirmation was already used.');
}
