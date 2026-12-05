// Lab queries (SDD §12.4): sample.list, testOrder.list (tabs), testOrder.get.
import {
  SampleListInput,
  SampleListOutput,
  TestOrderDTO,
  TestOrderGetInput,
  TestOrderListInput,
  TestOrderListOutput,
} from '@herbproof/shared';

import { defineQuery } from '../../core/command/defineQuery.js';
import { AppError } from '../../core/errors/AppError.js';

import { sampleInclude, testOrderInclude, toSampleDTO, toTestOrderDTO } from './dto.js';

import type { Prisma } from '../../generated/prisma/client.js';

export const sampleList = defineQuery({
  name: 'sample.list',
  roles: 'ANY_MEMBER',
  input: SampleListInput,
  output: SampleListOutput,
  describe: {
    en: 'List samples your organisation took, newest first',
    hi: 'आपके संगठन द्वारा लिए गए नमूनों की सूची, नवीनतम पहले',
    mr: 'तुमच्या संस्थेने घेतलेल्या नमुन्यांची यादी, नवीनतम आधी',
  },
  handler: async (ctx, input, db) => {
    const rows = await db.sample.findMany({
      where: {
        operation: { orgId: ctx.orgId },
        ...(input.lotId && { lotId: input.lotId }),
        ...(input.status && { status: input.status }),
        ...(input.cursor && { id: { lt: input.cursor } }),
      },
      orderBy: { id: 'desc' },
      take: input.limit + 1,
      include: sampleInclude,
    });
    const page = rows.slice(0, input.limit);
    return {
      items: page.map((s) => toSampleDTO(s, ctx.orgId)),
      nextCursor: rows.length > input.limit ? (page.at(-1)?.id ?? null) : null,
    };
  },
  copilot: { expose: true },
});

const TABS: Record<string, Prisma.TestOrderWhereInput> = {
  new: { status: 'REQUESTED' },
  in_progress: {
    status: { in: ['ACCEPTED', 'IN_PROGRESS'] },
    resultSets: { none: { status: 'RETURNED' } },
  },
  returned: { resultSets: { some: { status: 'RETURNED' } } },
  submitted: { status: 'SUBMITTED' },
  signed: { status: 'SIGNED' },
  closed: { status: { in: ['REJECTED', 'CANCELLED'] } },
};

export const testOrderList = defineQuery({
  name: 'testOrder.list',
  roles: 'ANY_MEMBER',
  input: TestOrderListInput,
  output: TestOrderListOutput,
  describe: {
    en: 'List test orders addressed to your lab or placed by your organisation, by tab',
    hi: 'आपकी लैब को आए या आपके संगठन द्वारा दिए गए टेस्ट ऑर्डर की सूची, टैब के अनुसार',
    mr: 'तुमच्या प्रयोगशाळेला आलेल्या किंवा तुमच्या संस्थेने दिलेल्या चाचणी ऑर्डर, टॅबनुसार',
  },
  handler: async (ctx, input, db) => {
    const rows = await db.testOrder.findMany({
      where: {
        ...(input.side === 'LAB' ? { labOrgId: ctx.orgId } : { requestingOrgId: ctx.orgId }),
        ...(input.tab && TABS[input.tab]),
        ...(input.cursor && { id: { lt: input.cursor } }),
      },
      orderBy: { id: 'desc' },
      take: input.limit + 1,
      include: testOrderInclude,
    });
    const page = rows.slice(0, input.limit);
    return {
      items: page.map((t) => toTestOrderDTO(t, ctx.orgId)),
      nextCursor: rows.length > input.limit ? (page.at(-1)?.id ?? null) : null,
    };
  },
  copilot: { expose: true },
});

export const testOrderGet = defineQuery({
  name: 'testOrder.get',
  roles: 'ANY_MEMBER',
  input: TestOrderGetInput,
  output: TestOrderDTO,
  describe: {
    en: 'Show a test order by its code: sample, lab, pinned spec version and status',
    hi: 'कोड से टेस्ट ऑर्डर दिखाएँ: नमूना, लैब, स्पेक संस्करण और स्थिति',
    mr: 'कोडनुसार चाचणी ऑर्डर दाखवा: नमुना, प्रयोगशाळा, स्पेक आवृत्ती आणि स्थिती',
  },
  handler: async (ctx, input, db) => {
    const t = await db.testOrder.findUnique({
      where: input.code ? { code: input.code } : { id: input.testOrderId ?? '' },
      include: testOrderInclude,
    });
    if (!t || (t.requestingOrgId !== ctx.orgId && t.labOrgId !== ctx.orgId)) {
      throw new AppError('E_NOT_FOUND', { message: 'Test order not found.' });
    }
    return toTestOrderDTO(t, ctx.orgId);
  },
  copilot: { expose: true },
});
