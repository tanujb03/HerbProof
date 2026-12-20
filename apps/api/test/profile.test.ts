// profile.update (P50): a user's own theme, language, voice and tour preferences; `me` returns them.
import { v7 as uuidv7 } from 'uuid';
import { describe, expect, it } from 'vitest';

import '../src/modules/index.js';
import { runCommand, runQuery } from '../src/core/command/runner.js';
import { prisma } from '../src/db/prisma.js';

import { codeOf } from './helpers/world.js';

import type { UserCtx } from '../src/core/command/types.js';

async function user(): Promise<UserCtx> {
  const id = uuidv7();
  await prisma.user.create({ data: { id, name: 'Pref', email: `pref-${id}@test.local` } });
  return {
    requestId: uuidv7(),
    user: { id, name: 'Pref', locale: 'en' },
    orgId: null,
    roles: [],
    isSandbox: false,
    via: 'UI',
  };
}

describe('profile.update', () => {
  it('saves theme, language, voice and tour step; me returns them', async () => {
    const ctx = await user();
    const before = (await runQuery('me', {}, ctx)).data as {
      user: { theme: string; voiceEnabled: boolean; tourStep: number | null };
    };
    expect(before.user).toMatchObject({ theme: 'system', voiceEnabled: true, tourStep: null });
    const out = (
      await runCommand(
        'profile.update',
        { theme: 'dark', locale: 'mr', voiceEnabled: false, tourStep: 3 },
        ctx,
      )
    ).data;
    expect(out).toMatchObject({ theme: 'dark', locale: 'mr', voiceEnabled: false, tourStep: 3 });
    const after = (await runQuery('me', {}, ctx)).data as { user: Record<string, unknown> };
    expect(after.user).toMatchObject({
      theme: 'dark',
      locale: 'mr',
      voiceEnabled: false,
      tourStep: 3,
    });
    expect(
      await prisma.auditEvent.count({
        where: { command: 'profile.update', entityId: ctx.user.id },
      }),
    ).toBe(1);
  });

  it('refuses an empty change or an unknown theme', async () => {
    const ctx = await user();
    expect(await codeOf(runCommand('profile.update', {}, ctx))).not.toBe('OK');
    expect(await codeOf(runCommand('profile.update', { theme: 'neon' }, ctx))).not.toBe('OK');
  });
});
