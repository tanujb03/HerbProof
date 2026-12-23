// Evidence queries: storage usage for the settings screen (SDD §17, ADR-0006).
import { z } from 'zod';

import { EvidenceListInput, EvidenceListOutput, StorageUsageDTO } from '@herbproof/shared';

import { defineQuery } from '../../core/command/defineQuery.js';
import { storageUsage } from '../../core/storage/budget.js';

import { toEvidenceDTO } from './service.js';

export const storageUsageQuery = defineQuery({
  name: 'storage.usage',
  roles: 'ANY_MEMBER',
  input: z.object({}),
  output: StorageUsageDTO,
  describe: {
    en: "How much file storage your organisation uses, and what's left",
    hi: 'आपका संगठन कितना फ़ाइल संग्रहण इस्तेमाल करता है, और कितना बचा है',
    mr: 'तुमची संस्था किती फाइल साठवण वापरते आणि किती उरली आहे',
  },
  handler: (ctx, _input, db) => storageUsage(db, ctx),
  copilot: { expose: true },
});

export const evidenceList = defineQuery({
  name: 'evidence.list',
  roles: 'ANY_MEMBER',
  input: EvidenceListInput,
  output: EvidenceListOutput,
  describe: {
    en: 'List the files your organisation attached to a lot, sample, order or review',
    hi: 'किसी लॉट, सैंपल, ऑर्डर या समीक्षा से आपके संगठन की जोड़ी गई फ़ाइलों की सूची',
    mr: 'लॉट, नमुना, ऑर्डर किंवा पुनरावलोकनाला तुमच्या संस्थेने जोडलेल्या फाइलींची यादी',
  },
  handler: async (ctx, input, db) => {
    // R12: only the caller's own org's files, whoever else can see the record.
    const rows = await db.evidence.findMany({
      where: { orgId: ctx.orgId, linkedType: input.linkedType, linkedId: input.linkedId },
      orderBy: { createdAt: 'desc' },
      include: { uploader: { select: { name: true } } },
      take: 100,
    });
    const replaced = new Set(
      rows.map((r) => r.supersedesId).filter((x): x is string => x !== null),
    );
    return {
      items: rows.map((r) => ({
        ...toEvidenceDTO(r),
        uploaderName: r.uploader.name,
        superseded: replaced.has(r.id),
      })),
    };
  },
  copilot: { expose: true },
});
