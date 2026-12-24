// The runner: validate → authz → tier → idempotency → tx(policy, handler, audit, idempotency) → receipt.
// Every write in HerbProof goes through runCommand (SDD §6.3, R7, R8, R10, R11, R14).
import { prisma } from '../../db/prisma.js';
import { withTx } from '../../db/tx.js';
import { writeAuditEvents } from '../audit/auditLog.js';
import { toJsonSafe } from '../canonical.js';
import { now, pinnedInstant, runPinnedAt } from '../clock.js';
import { allocateCodes, CodeBook } from '../codes/codeGenerator.js';
import { AppError } from '../errors/AppError.js';
import {
  findReplay,
  isDuplicateKeyError,
  requestHash,
  storeResponse,
} from '../idempotency/idempotency.js';
import { logger } from '../logger.js';
import { recordLockRelease } from '../metrics/lockTiming.js';
import { assertSandboxOpen } from '../sandboxState.js';

import { settle } from './afterCommit.js';
import { verify } from './confirmation.js';
import { getCommand, getQuery } from './registry.js';

import type { AnyCommandDef, AnyQueryDef, CommandResult, Ctx, UserCtx } from './types.js';

export interface RunOptions {
  idempotencyKey?: string;
  /**
   * Seed only (SDD §14): fixed codes per prefix (e.g. { LOT: ['AGG-01'] }) for the sandbox story.
   * Honoured only for `via: 'SYSTEM'` in a sandbox org; anything else is refused.
   */
  codeOverride?: Readonly<Record<string, readonly string[]>>;
  /**
   * Seed only (chapter 09c): replay this command at a past instant, so the sandbox history spreads
   * over weeks. Every write time agrees with it (core/clock.ts). Honoured only for `via: 'SYSTEM'`
   * in a sandbox org, and never in the future; anything else is refused. Real orgs always get the
   * server time.
   */
  at?: Date;
}

type AnyCtx = Ctx | UserCtx;

/** Step 3 (shared with queries): role intersection, or any member; and the right scope. */
function assertAllowed(def: AnyCommandDef | AnyQueryDef, ctx: AnyCtx): void {
  const scope = def.scope ?? 'ORG';
  if (scope === 'ORG' && ctx.orgId === null) {
    throw new AppError('E_FORBIDDEN', { message: 'Choose an organisation first.' });
  }
  if (def.roles === 'ANY_MEMBER') return;
  const held: readonly string[] = ctx.roles;
  if (!def.roles.some((r) => held.includes(r))) throw new AppError('E_FORBIDDEN');
}

/** Lot row locks are released at commit/rollback: record how long they were held. */
function reportLockHold(tx: object | null, command: string, ok: boolean): void {
  if (!tx) return;
  const ms = recordLockRelease(tx, command, ok);
  if (ms !== null)
    logger.debug({ command, lockHeldMs: Math.round(ms * 10) / 10, ok }, 'lot locks released');
}

export function runCommand(
  name: string,
  rawInput: unknown,
  ctx: AnyCtx,
  opts: RunOptions = {},
): Promise<CommandResult<unknown>> {
  // One instant per command (core/clock.ts): the server time, or the seed's replay time.
  if (opts.at === undefined)
    return runPinnedAt(new Date(), () => execute(name, rawInput, ctx, opts));
  if (!(ctx.via === 'SYSTEM' && ctx.isSandbox)) {
    return Promise.reject(
      new AppError('E_FORBIDDEN', { message: 'A replay time is only for the sandbox seed.' }),
    );
  }
  if (!(opts.at.getTime() <= Date.now())) {
    return Promise.reject(
      new AppError('E_VALIDATION', { message: 'Replay time is in the future.' }),
    );
  }
  return runPinnedAt(opts.at, () => execute(name, rawInput, ctx, opts));
}

async function execute(
  name: string,
  rawInput: unknown,
  ctx: AnyCtx,
  opts: RunOptions,
): Promise<CommandResult<unknown>> {
  // 1. Look up the definition.
  const def = getCommand(name);
  if (!def) throw new AppError('E_NOT_FOUND', { message: `Unknown command "${name}".` });

  // 2. Validate the input (ZodError → E_VALIDATION in the error handler).
  const input: unknown = def.input.parse(rawInput);

  // 3. Roles (R10 for the Copilot: it holds exactly the user's roles).
  assertAllowed(def, ctx);

  // 3b. The shared sandbox is being rebuilt: visitors wait (the seed itself runs as SYSTEM).
  if (ctx.isSandbox && ctx.via !== 'SYSTEM' && def.name !== 'sandbox.reset') assertSandboxOpen();

  // 4. Tier: RESERVED is human-only (R11); Copilot WRITEs need a confirmation token (R14).
  if (ctx.via === 'COPILOT') {
    if (def.tier === 'RESERVED') throw new AppError('E_RESERVED_HUMAN_ONLY');
    if (def.tier === 'WRITE') await verify(ctx, def, input);
  }

  // 5. Idempotency (R8): WRITE/RESERVED, and DRAFT when a key is given.
  const key = opts.idempotencyKey;
  const useIdempotency = key !== undefined;
  const hash = useIdempotency ? requestHash(def.name, input) : '';
  if (useIdempotency) {
    const replay = await findReplay(ctx.user.id, key, hash);
    if (replay !== null) return replay as CommandResult<unknown>;
  }

  if (opts.codeOverride && !(ctx.via === 'SYSTEM' && ctx.isSandbox)) {
    throw new AppError('E_FORBIDDEN', { message: 'Fixed codes are only for the sandbox seed.' });
  }

  // 5b. Human codes, in their own short transaction before ours (ADR-0011). Gaps on failure are fine.
  const codeBook = def.codes ? await allocateCodes(prisma, def.codes(input)) : CodeBook.EMPTY;

  let lastTx: object | null = null;
  try {
    // 6. One transaction for everything below.
    const result = await withTx(
      async (tx) => {
        lastTx = tx;
        // 6b. The command's instant: DB defaults (app_now()) read this transaction-local setting.
        const at = pinnedInstant();
        if (at) await tx.$executeRaw`SELECT set_config('herbproof.now', ${at.toISOString()}, true)`;
        // 7. Record-level policy, then the domain logic.
        if (def.policy) await def.policy(ctx, input, tx);
        const output: unknown = def.output.parse(
          await def.handler(ctx, input, tx, codeBook.session(opts.codeOverride)),
        );

        // 8. One audit_event per affected entity (R7). No tier but READ may skip it.
        const entries = def.audit(input, output);
        if (entries.length === 0) {
          throw new AppError('E_INTERNAL', { message: `Command "${def.name}" audited no entity.` });
        }
        const auditIds = await writeAuditEvents(tx, ctx, def.name, entries);

        const result = toJsonSafe({
          ok: true,
          data: output,
          receipt: { command: def.name, auditIds, at: now().toISOString() },
        }) as CommandResult<unknown>;

        // 9. Store the response under the key, in the same transaction.
        if (useIdempotency) {
          await storeResponse(tx, {
            userId: ctx.user.id,
            key,
            command: def.name,
            hash,
            response: result,
          });
        }
        // 10. Commit happens when this callback returns.
        return result;
      },
      { isolationLevel: def.isolation ?? 'ReadCommitted' },
    );
    reportLockHold(lastTx, def.name, true);
    settle(lastTx, true);
    if (def.after) await def.after(ctx, input, result.data);
    return result;
  } catch (err) {
    reportLockHold(lastTx, def.name, false);
    settle(lastTx, false);
    // A concurrent request with the same key committed first: replay it (or report a mismatch).
    if (useIdempotency && isDuplicateKeyError(err)) {
      const replay = await findReplay(ctx.user.id, key, hash);
      if (replay !== null) return replay as CommandResult<unknown>;
    }
    throw err;
  }
}

export async function runQuery(
  name: string,
  rawInput: unknown,
  ctx: AnyCtx,
): Promise<{ ok: true; data: unknown }> {
  const def = getQuery(name);
  if (!def) throw new AppError('E_NOT_FOUND', { message: `Unknown query "${name}".` });
  const input: unknown = def.input.parse(rawInput);
  assertAllowed(def, ctx);
  if (ctx.isSandbox && ctx.via !== 'SYSTEM') assertSandboxOpen();
  const output: unknown = def.output.parse(await def.handler(ctx, input, prisma));
  return toJsonSafe({ ok: true, data: output }) as { ok: true; data: unknown };
}
