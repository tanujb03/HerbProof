// Passport publish / revoke (SDD §12.7, P47). QA of the holder org publishes; the issuing org or the
// current holder may revoke. One passport row per lot; a revoked one can be published again.
import { v7 as uuidv7 } from 'uuid';

import { PassportPublishInput, PassportRefDTO, PassportRevokeInput } from '@herbproof/shared';

import { roles } from '../../core/authz/roles.js';
import { defineCommand } from '../../core/command/defineCommand.js';
import { AppError } from '../../core/errors/AppError.js';

import { buildPassport } from './service.js';
import { newSlug } from './slug.js';

import type { Tx } from '../../db/tx.js';

const toRef = (p: { lotId: string; slug: string; publishedAt: Date; revokedAt: Date | null }) => ({
  lotId: p.lotId,
  slug: p.slug,
  path: `/p/${p.slug}`,
  publishedAt: p.publishedAt.toISOString(),
  revokedAt: p.revokedAt?.toISOString() ?? null,
});

async function freeSlug(tx: Tx): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const slug = newSlug();
    if (!(await tx.passport.findUnique({ where: { slug }, select: { id: true } }))) return slug;
  }
  throw new AppError('E_INTERNAL', { message: 'Could not allocate a passport link.' });
}

export const passportPublish = defineCommand({
  name: 'passport.publish',
  tier: 'WRITE',
  roles: roles('qa'),
  input: PassportPublishInput,
  output: PassportRefDTO,
  describe: {
    en: 'Publish a public passport for a lot your organisation holds (whitelisted fields only)',
    hi: 'अपने संगठन के लॉट का सार्वजनिक पासपोर्ट प्रकाशित करें (केवल अनुमत जानकारी)',
    mr: 'तुमच्या संस्थेकडील लॉटचा सार्वजनिक पासपोर्ट प्रकाशित करा (फक्त परवानगी असलेली माहिती)',
  },
  criticalFields: ['lotId'],
  handler: async (ctx, input, tx) => {
    const lot = await tx.lot.findUnique({
      where: { id: input.lotId },
      select: { id: true, code: true, holderOrgId: true, originOrgId: true },
    });
    if (!lot || (lot.holderOrgId !== ctx.orgId && lot.originOrgId !== ctx.orgId)) {
      throw new AppError('E_NOT_FOUND', { message: 'Lot not found.' });
    }
    if (lot.holderOrgId !== ctx.orgId) throw new AppError('E_NOT_HOLDER');
    if (!lot.code)
      throw new AppError('E_LOT_NOT_USABLE', {
        message: 'Submit the lot before publishing a passport.',
      });
    const existing = await tx.passport.findUnique({ where: { lotId: lot.id } });
    if (existing && existing.revokedAt === null) {
      throw new AppError('E_ALREADY_EXISTS', {
        message: 'This lot already has a published passport.',
      });
    }
    const data = {
      slug: await freeSlug(tx),
      orgId: ctx.orgId,
      publishedBy: ctx.user.id,
      publishedAt: new Date(),
      revokedAt: null,
    };
    const passport = existing
      ? await tx.passport.update({ where: { id: existing.id }, data })
      : await tx.passport.create({ data: { id: uuidv7(), lotId: lot.id, ...data } });
    // Fail now, not on the public page, if the whitelist can't be built.
    const org = await tx.organization.findUniqueOrThrow({
      where: { id: ctx.orgId },
      select: { name: true, isSandbox: true },
    });
    await buildPassport(tx, { ...passport, org });
    return toRef(passport);
  },
  audit: (_input, out) => [
    { entityType: 'LOT', entityId: out.lotId, after: { passport: out.slug, published: true } },
  ],
  copilot: { expose: true },
});

export const passportRevoke = defineCommand({
  name: 'passport.revoke',
  tier: 'WRITE',
  roles: roles('qa'),
  input: PassportRevokeInput,
  output: PassportRefDTO,
  describe: {
    en: 'Take a lot’s public passport offline',
    hi: 'लॉट का सार्वजनिक पासपोर्ट हटाएँ',
    mr: 'लॉटचा सार्वजनिक पासपोर्ट काढून टाका',
  },
  criticalFields: ['lotId'],
  handler: async (ctx, input, tx) => {
    const p = await tx.passport.findUnique({
      where: { lotId: input.lotId },
      include: { lot: { select: { holderOrgId: true } } },
    });
    if (!p || (p.orgId !== ctx.orgId && p.lot.holderOrgId !== ctx.orgId)) {
      throw new AppError('E_NOT_FOUND', { message: 'Passport not found.' });
    }
    if (p.revokedAt !== null)
      throw new AppError('E_CONFLICT_VERSION', { message: 'This passport is already offline.' });
    return toRef(
      await tx.passport.update({ where: { id: p.id }, data: { revokedAt: new Date() } }),
    );
  },
  audit: (_input, out) => [
    { entityType: 'LOT', entityId: out.lotId, after: { passport: out.slug, revoked: true } },
  ],
  copilot: { expose: true },
});
