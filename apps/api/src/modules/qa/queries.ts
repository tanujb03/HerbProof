// QA queries (SDD §12.4): qa.list, qa.dossier.
import { DossierDTO, QaListInput, QaListOutput, QaReviewRef } from '@herbproof/shared';

import { defineQuery } from '../../core/command/defineQuery.js';

import { buildDossier } from './dossier.js';
import { reviewInclude, toQaReviewDTO } from './dto.js';

export const qaList = defineQuery({
  name: 'qa.list',
  roles: 'ANY_MEMBER',
  input: QaListInput,
  output: QaListOutput,
  describe: {
    en: 'List QA reviews of your organisation, newest first (filter by status)',
    hi: 'आपके संगठन की QA समीक्षाओं की सूची, नवीनतम पहले',
    mr: 'तुमच्या संस्थेची QA पुनरावलोकने, नवीनतम आधी',
  },
  handler: async (ctx, input, db) => {
    const rows = await db.qaReview.findMany({
      where: {
        orgId: ctx.orgId,
        ...(input.status && { status: input.status }),
        ...(input.cursor && { id: { lt: input.cursor } }),
      },
      orderBy: { id: 'desc' },
      take: input.limit + 1,
      include: reviewInclude,
    });
    const page = rows.slice(0, input.limit);
    return {
      items: page.map(toQaReviewDTO),
      nextCursor: rows.length > input.limit ? (page.at(-1)?.id ?? null) : null,
    };
  },
  copilot: { expose: true },
});

export const qaDossier = defineQuery({
  name: 'qa.dossier',
  roles: 'ANY_MEMBER',
  input: QaReviewRef,
  output: DossierDTO,
  describe: {
    en: 'Show the QA dossier of a review: quantities, custody, sample, signed results, evaluation, origins, evidence',
    hi: 'QA समीक्षा का डोज़ियर दिखाएँ: मात्रा, हस्तांतरण, नमूना, परिणाम, मूल्यांकन, मूल, साक्ष्य',
    mr: 'QA पुनरावलोकनाचे दस्तऐवज दाखवा: प्रमाण, हस्तांतरण, नमुना, निकाल, मूल्यमापन, मूळ, पुरावे',
  },
  handler: async (ctx, input, db) => buildDossier(db, ctx, input.reviewId),
  copilot: { expose: true },
});
