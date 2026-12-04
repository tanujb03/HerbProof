// Fake definitions that exercise every runner branch. Registered only when a test imports this file.
import { v7 as uuidv7 } from 'uuid';
import { z } from 'zod';

import { nextCode } from '../../src/core/codes/codeGenerator.js';
import { defineCommand } from '../../src/core/command/defineCommand.js';
import { defineQuery } from '../../src/core/command/defineQuery.js';

const describe = { en: 'Test command', hi: 'Test command', mr: 'Test command' };

export const EchoInput = z.object({
  message: z.string().min(1),
  entities: z.number().int().min(1).max(5).default(1),
  fail: z.boolean().default(false),
});
const EchoOutput = z.object({
  message: z.string(),
  code: z.string(),
  entityIds: z.array(z.uuid()),
});

export const echo = defineCommand({
  name: 'test.echo',
  tier: 'WRITE',
  roles: ['COLLECTOR'],
  input: EchoInput,
  output: EchoOutput,
  describe,
  handler: async (_ctx, input, tx) => {
    // A real write inside the transaction, so rollback is observable.
    const code = await nextCode(tx, 'TST');
    if (input.fail) throw new Error('handler failed on purpose');
    return {
      message: input.message,
      code,
      entityIds: Array.from({ length: input.entities }, () => uuidv7()),
    };
  },
  audit: (input, out) =>
    out.entityIds.map((id) => ({
      entityType: 'TEST',
      entityId: id,
      after: { message: input.message },
    })),
});

export const reserved = defineCommand({
  name: 'test.reserved',
  tier: 'RESERVED',
  roles: ['QA_MANAGER'],
  input: z.object({}),
  output: z.object({ id: z.uuid() }),
  describe,
  handler: () => Promise.resolve({ id: uuidv7() }),
  audit: (_i, out) => [{ entityType: 'TEST', entityId: out.id }],
});

export const draft = defineCommand({
  name: 'test.draft',
  tier: 'DRAFT',
  roles: 'ANY_MEMBER',
  input: z.object({ note: z.string() }),
  output: z.object({ id: z.uuid() }),
  describe,
  handler: () => Promise.resolve({ id: uuidv7() }),
  audit: (_i, out) => [{ entityType: 'TEST', entityId: out.id }],
});

export const noAudit = defineCommand({
  name: 'test.noAudit',
  tier: 'WRITE',
  roles: 'ANY_MEMBER',
  input: z.object({}),
  output: z.object({ code: z.string() }),
  describe,
  handler: async (_ctx, _input, tx) => ({ code: await nextCode(tx, 'NOA') }),
  audit: () => [],
});

export const userScoped = defineCommand({
  name: 'test.userScoped',
  tier: 'WRITE',
  scope: 'USER',
  roles: 'ANY_MEMBER',
  input: z.object({}),
  output: z.object({ id: z.uuid(), orgId: z.null() }),
  describe,
  handler: (ctx) => Promise.resolve({ id: uuidv7(), orgId: ctx.orgId }),
  audit: (_i, out) => [{ entityType: 'TEST', entityId: out.id }],
});

export const ping = defineQuery({
  name: 'test.ping',
  roles: ['COLLECTOR'],
  input: z.object({ n: z.coerce.number().int().default(1) }),
  output: z.object({ pong: z.number(), orgId: z.uuid() }),
  describe,
  handler: (ctx, input) => Promise.resolve({ pong: input.n * 2, orgId: ctx.orgId }),
});
