// Command/query contracts (SDD §6.3, §12.1). One definition drives HTTP, authz, idempotency,
// audit and (later) the Copilot tool.
import type { prisma } from '../../db/prisma.js';
import type { Tx } from '../../db/tx.js';
import type { CodeCursor, CodeRequest } from '../codes/codeGenerator.js';
import type { Role } from '@herbproof/shared';
import type { ZodType } from 'zod';

export type Tier = 'READ' | 'DRAFT' | 'WRITE' | 'RESERVED';
export type Via = 'UI' | 'COPILOT' | 'SYSTEM';
export type Locale = 'en' | 'hi' | 'mr';

/**
 * ORG (default): needs X-Org-Id + an ACTIVE membership; ctx.orgId is set.
 * USER: session only (e.g. org.create, invite.accept, `me`); there is no org yet.
 */
export type Scope = 'ORG' | 'USER';

export interface CtxUser {
  id: string;
  name: string;
  locale: Locale;
}

export interface CopilotCtx {
  taskId: string;
  stepId: string;
  confirmToken?: string;
}

export interface Ctx {
  requestId: string;
  user: CtxUser;
  orgId: string;
  roles: Role[];
  isSandbox: boolean;
  via: Via;
  copilot?: CopilotCtx;
}

/** Context for USER-scoped definitions: no org has been chosen. */
export interface UserCtx {
  requestId: string;
  user: CtxUser;
  orgId: null;
  roles: [];
  isSandbox: false;
  via: Via;
  copilot?: CopilotCtx;
}

export type CtxFor<S extends Scope> = S extends 'USER' ? UserCtx : Ctx;

export interface Preview {
  title: string;
  lines: { label: string; value: string }[];
  effects: string[];
}

export interface AuditEntry {
  entityType: string;
  entityId: string;
  /** Only for USER-scoped commands that act on an org (e.g. org.create); defaults to ctx.orgId. */
  orgId?: string;
  before?: unknown;
  after?: unknown;
}

export type Db = typeof prisma;
export type { CodeCursor, CodeRequest };
export type IsolationLevel = 'ReadCommitted' | 'Serializable';
export type Describe = Record<Locale, string>;

export interface CommandDef<I, O, S extends Scope = 'ORG'> {
  name: string;
  tier: Exclude<Tier, 'READ'>;
  scope?: S;
  roles: Role[] | 'ANY_MEMBER';
  input: ZodType<I>;
  output: ZodType<O>;
  describe: Describe;
  /** Values the Copilot must read back before a WRITE (SDD §15.7). */
  criticalFields?: (keyof I & string)[];
  /** Serializable for operations/QA (quantities); ReadCommitted otherwise. */
  isolation?: IsolationLevel;
  policy?: (ctx: CtxFor<S>, input: I, tx: Tx) => Promise<void>;
  preview?: (ctx: CtxFor<S>, input: I, tx: Tx) => Promise<Preview>;
  /**
   * Human codes this command will need, allocated by the runner BEFORE its transaction (ADR-0011),
   * so no transaction holds lot locks while waiting on the code counter. Take them with `codes.take`.
   */
  codes?: (input: I) => CodeRequest;
  handler: (ctx: CtxFor<S>, input: I, tx: Tx, codes: CodeCursor) => Promise<O>;
  /**
   * Work that must run after the transaction committed and before the caller gets the result
   * (e.g. the sandbox reset re-seeding through other commands). Awaited by the runner.
   */
  after?: (ctx: CtxFor<S>, input: I, output: O) => Promise<void>;
  audit: (input: I, output: O) => AuditEntry[];
  copilot?: { expose: boolean };
}

export interface QueryDef<I, O, S extends Scope = 'ORG'> {
  name: string;
  scope?: S;
  roles: Role[] | 'ANY_MEMBER';
  input: ZodType<I>;
  output: ZodType<O>;
  describe: Describe;
  handler: (ctx: CtxFor<S>, input: I, db: Db) => Promise<O>;
  copilot?: { expose: boolean };
}

/** Erased forms the registry and runner work with. */
/* eslint-disable @typescript-eslint/no-explicit-any -- the registry stores heterogeneous definitions */
export type AnyCommandDef = CommandDef<any, any, Scope>;
export type AnyQueryDef = QueryDef<any, any, Scope>;
/* eslint-enable @typescript-eslint/no-explicit-any */

export interface Receipt {
  command: string;
  auditIds: string[];
  at: string;
}

export interface CommandResult<O> {
  ok: true;
  data: O;
  receipt: Receipt;
}
