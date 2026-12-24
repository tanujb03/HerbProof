// Investigations and recall (SDD §13.5, R15): flags are the only cross-org write and never change
// another org's lot; recall is the holder's RESERVED decision.

import {
  InvestigationClearDTO,
  InvestigationClearInput,
  InvestigationRaiseDTO,
  InvestigationRaiseInput,
  LotRecallInput,
  LotView,
} from '@herbproof/shared';

import { roles } from '../../core/authz/roles.js';
import { newId, now } from '../../core/clock.js';
import { defineCommand } from '../../core/command/defineCommand.js';
import { AppError } from '../../core/errors/AppError.js';
import { notify } from '../../core/notify/notify.js';
import { lotInclude, toLotView } from '../lots/dto.js';
import { lockLots } from '../operations/service.js';

import { invalidateLineage } from './cache.js';
import { impactRows } from './service.js';

export const investigationRaise = defineCommand({
  name: 'investigation.raise',
  tier: 'WRITE',
  roles: roles('qa'),
  input: InvestigationRaiseInput,
  output: InvestigationRaiseDTO,
  describe: {
    en: 'Raise an investigation: flag every lot related to this one and notify their holders',
    hi: 'जाँच शुरू करें: इस लॉट से जुड़े हर लॉट को चिह्नित करें और धारकों को सूचित करें',
    mr: 'तपास सुरू करा: या लॉटशी संबंधित प्रत्येक लॉट चिन्हांकित करा आणि धारकांना कळवा',
  },
  criticalFields: ['rootLotId', 'reason'],
  handler: async (ctx, input, tx) => {
    const root = await tx.lot.findUnique({
      where: { id: input.rootLotId },
      select: { id: true, code: true },
    });
    const rows = root ? await impactRows(tx, root.id, true) : [];
    const ids = rows.map((r) => r.id);
    // The actor's org must be part of this lineage (held or originated a lot, or moved one).
    const inLineage =
      rows.some((r) => r.holder_org_id === ctx.orgId || r.origin_org_id === ctx.orgId) ||
      (await tx.transfer.count({
        where: { lotId: { in: ids }, OR: [{ fromOrgId: ctx.orgId }, { toOrgId: ctx.orgId }] },
      })) > 0;
    if (!root || !inLineage) throw new AppError('E_NOT_FOUND', { message: 'Lot not found.' });

    const alreadyOpen = new Set(
      (
        await tx.investigationFlag.findMany({
          where: { lotId: { in: ids }, raisedByOrgId: ctx.orgId, status: 'OPEN' },
          select: { lotId: true },
        })
      ).map((f) => f.lotId),
    );
    // Flags are advisory to OTHER holders (SDD §4.4): the raiser handles its own lots through QA.
    const targets = rows.filter(
      (r) => r.recalled_at === null && !alreadyOpen.has(r.id) && r.holder_org_id !== ctx.orgId,
    );
    if (targets.length === 0) {
      throw new AppError('E_VALIDATION', {
        message:
          'Every related lot held by another organisation is already flagged by you or recalled.',
      });
    }
    const flags = targets.map((r) => ({
      id: newId(),
      lotId: r.id,
      raisedByOrgId: ctx.orgId,
      raisedByUserId: ctx.user.id,
      rootLotId: root.id,
      reason: input.reason,
    }));
    await tx.investigationFlag.createMany({ data: flags });
    // R15: no status or quantity is touched. Every holder and origin org is told (system notification).
    const raiser = await tx.organization.findUniqueOrThrow({
      where: { id: ctx.orgId },
      select: { name: true },
    });
    const orgs = new Set(targets.flatMap((r) => [r.holder_org_id, r.origin_org_id]));
    for (const orgId of orgs) {
      await notify(tx, {
        orgId,
        type: 'INVESTIGATION_RAISED',
        entityType: 'LOT',
        entityId: root.id,
        payload: {
          rootCode: root.code,
          link: `/app/trace/${root.code ?? root.id}`,
          reason: input.reason,
          by: raiser.name,
        },
      });
    }
    invalidateLineage(tx, ids);
    return {
      rootLotId: root.id,
      rootCode: root.code,
      flagIds: flags.map((f) => f.id),
      flaggedLotIds: flags.map((f) => f.lotId),
      skipped: {
        recalled: rows.filter((r) => r.recalled_at !== null).length,
        alreadyOpen: rows.filter((r) => r.recalled_at === null && alreadyOpen.has(r.id)).length,
        own: rows.filter((r) => r.recalled_at === null && r.holder_org_id === ctx.orgId).length,
      },
      orgsNotified: orgs.size,
    };
  },
  audit: (input, out) =>
    out.flagIds.map((id, i) => ({
      entityType: 'INVESTIGATION_FLAG',
      entityId: id,
      after: {
        lotId: out.flaggedLotIds[i],
        rootLotId: out.rootLotId,
        reason: input.reason,
        status: 'OPEN',
      },
    })),
  copilot: { expose: true },
});

export const investigationClear = defineCommand({
  name: 'investigation.clear',
  tier: 'WRITE',
  roles: roles('qa'),
  input: InvestigationClearInput,
  output: InvestigationClearDTO,
  describe: {
    en: 'Clear an investigation flag (the raising organisation or the lot’s holder)',
    hi: 'जाँच का चिह्न हटाएँ (जाँच शुरू करने वाला संगठन या लॉट धारक)',
    mr: 'तपासाचे चिन्ह काढा (तपास सुरू करणारी संस्था किंवा लॉट धारक)',
  },
  criticalFields: ['reason'],
  handler: async (ctx, input, tx) => {
    const flags =
      'flagId' in input
        ? await tx.investigationFlag.findMany({
            where: { id: input.flagId },
            include: { lot: { select: { holderOrgId: true } } },
          })
        : await tx.investigationFlag.findMany({
            where: { rootLotId: input.rootLotId, raisedByOrgId: ctx.orgId, status: 'OPEN' },
            include: { lot: { select: { holderOrgId: true } } },
          });
    const allowed = flags.filter(
      (f) => f.raisedByOrgId === ctx.orgId || f.lot.holderOrgId === ctx.orgId,
    );
    if (allowed.length === 0)
      throw new AppError('E_NOT_FOUND', { message: 'Investigation flag not found.' });
    const { count } = await tx.investigationFlag.updateMany({
      where: { id: { in: allowed.map((f) => f.id) }, status: 'OPEN' },
      data: { status: 'CLEARED', clearedByOrgId: ctx.orgId, clearedAt: now() },
    });
    if (count !== allowed.length)
      throw new AppError('E_CONFLICT_VERSION', { message: 'This flag was already cleared.' });
    invalidateLineage(
      tx,
      allowed.map((f) => f.lotId),
    );
    return { clearedFlagIds: allowed.map((f) => f.id), lotIds: allowed.map((f) => f.lotId) };
  },
  audit: (input, out) =>
    out.clearedFlagIds.map((id) => ({
      entityType: 'INVESTIGATION_FLAG',
      entityId: id,
      after: { status: 'CLEARED', reason: input.reason },
    })),
  copilot: { expose: true },
});

export const lotRecall = defineCommand({
  name: 'lot.recall',
  tier: 'RESERVED',
  roles: roles('qa'),
  input: LotRecallInput,
  output: LotView,
  describe: {
    en: 'Recall a lot your organisation holds (final; it can never be used again)',
    hi: 'अपने संगठन के पास का लॉट वापस बुलाएँ (अंतिम; फिर कभी उपयोग नहीं होगा)',
    mr: 'तुमच्या संस्थेकडील लॉट परत मागवा (अंतिम; पुन्हा कधीही वापरता येणार नाही)',
  },
  criticalFields: ['lotId', 'reason'],
  handler: async (ctx, input, tx) => {
    const lot = (await lockLots(tx, ctx, [input.lotId])).get(input.lotId);
    if (!lot) throw new AppError('E_NOT_FOUND');
    if (lot.holderOrgId !== ctx.orgId) throw new AppError('E_NOT_HOLDER');
    if (lot.recalledAt !== null)
      throw new AppError('E_CONFLICT_VERSION', { message: 'This lot is already recalled.' });
    const updated = await tx.lot.update({
      where: { id: lot.id },
      data: { recalledAt: now(), rowVersion: { increment: 1 } },
      include: lotInclude,
    });
    // Orgs investigating this lot learn that the holder acted.
    const raisers = await tx.investigationFlag.findMany({
      where: { lotId: lot.id, status: 'OPEN', raisedByOrgId: { not: ctx.orgId } },
      distinct: ['raisedByOrgId'],
      select: { raisedByOrgId: true },
    });
    for (const r of raisers) {
      await notify(tx, {
        orgId: r.raisedByOrgId,
        type: 'LOT_RECALLED',
        entityType: 'LOT',
        entityId: lot.id,
        payload: { lotCode: lot.code, reason: input.reason },
      });
    }
    invalidateLineage(tx, [lot.id]);
    return toLotView(updated, ctx.orgId);
  },
  audit: (input, out) => [
    { entityType: 'LOT', entityId: out.id, after: { recalled: true, reason: input.reason } },
  ],
  copilot: { expose: true },
});
