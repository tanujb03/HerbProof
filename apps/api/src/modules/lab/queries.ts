// Lab queries (SDD §12.4): sample.list, testOrder.list (tabs), testOrder.get.
import { z } from 'zod';

import {
  EvaluationDTO,
  ResultSetDTO,
  ResultSetEvaluateInput,
  ResultSetGetInput,
  SampleListInput,
  SampleListOutput,
  SampleSummaryOutput,
  TestOrderDTO,
  TestOrderGetInput,
  TestOrderListInput,
  TestOrderListOutput,
  TestOrderSummaryInput,
  TestOrderSummaryOutput,
  sampleStage,
} from '@herbproof/shared';

import { defineQuery } from '../../core/command/defineQuery.js';
import { AppError } from '../../core/errors/AppError.js';

import { sampleInclude, testOrderInclude, toSampleDTO, toTestOrderDTO, uuidv7Time } from './dto.js';
import { evaluate, type EvalResult } from './evaluator.js';
import { resultSetInclude, toResultSetDTO } from './resultSets.js';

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

/** 00:00 on the 1st of the current month in Asia/Kolkata (UTC+05:30, no DST). */
export function istMonthStart(now = new Date()): Date {
  const IST = 330 * 60_000;
  const local = new Date(now.getTime() + IST);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - IST);
}

export const sampleSummary = defineQuery({
  name: 'sample.summary',
  roles: 'ANY_MEMBER',
  input: z.object({}),
  output: SampleSummaryOutput,
  describe: {
    en: 'Counts of your samples by stage (not sent, at the lab, returned, signed) and kg sampled this month',
    hi: 'चरण के अनुसार आपके नमूनों की गिनती (नहीं भेजे, लैब में, लौटाए, हस्ताक्षरित) और इस महीने लिया गया किलो',
    mr: 'टप्प्यानुसार तुमच्या नमुन्यांची संख्या (न पाठवलेले, प्रयोगशाळेत, परत, स्वाक्षरी) आणि या महिन्यातील किलो',
  },
  handler: async (ctx, _input, db) => {
    const own = { operation: { orgId: ctx.orgId } };
    const [rows, month] = await Promise.all([
      db.sample.findMany({
        where: own,
        select: {
          status: true,
          testOrders: {
            orderBy: { id: 'desc' },
            take: 1,
            select: {
              status: true,
              resultSets: { orderBy: { version: 'desc' }, take: 1, select: { status: true } },
            },
          },
        },
      }),
      db.sample.aggregate({
        where: { ...own, takenAt: { gte: istMonthStart() } },
        _sum: { qtyG: true },
      }),
    ]);
    const out = { notSent: 0, atLab: 0, returned: 0, signed: 0 };
    for (const r of rows) {
      const o = r.testOrders[0];
      const stage = sampleStage(
        r.status,
        o ? { status: o.status, latestResultSetStatus: o.resultSets[0]?.status ?? null } : null,
      );
      if (stage === 'NOT_SENT') out.notSent += 1;
      else if (stage === 'AT_LAB') out.atLab += 1;
      else if (stage === 'RETURNED') out.returned += 1;
      else if (stage === 'SIGNED') out.signed += 1;
    }
    return { ...out, monthG: (month._sum.qtyG ?? 0n).toString() };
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
  // Waiting for a signature: a first submission (order SUBMITTED) or a submitted amendment (the
  // order stays SIGNED while v(n+1) is SUBMITTED).
  submitted: { OR: [{ status: 'SUBMITTED' }, { resultSets: { some: { status: 'SUBMITTED' } } }] },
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

export const testOrderSummary = defineQuery({
  name: 'testOrder.summary',
  roles: 'ANY_MEMBER',
  input: TestOrderSummaryInput,
  output: TestOrderSummaryOutput,
  describe: {
    en: 'Counts of test orders per tab, orders signed this week and the median turnaround',
    hi: 'हर टैब के टेस्ट ऑर्डर की गिनती, इस सप्ताह हस्ताक्षरित ऑर्डर और औसत समय',
    mr: 'प्रत्येक टॅबमधील चाचणी ऑर्डरची संख्या, या आठवड्यात स्वाक्षरी झालेल्या ऑर्डर आणि मध्य कालावधी',
  },
  handler: async (ctx, input, db) => {
    const mine: Prisma.TestOrderWhereInput =
      input.side === 'LAB' ? { labOrgId: ctx.orgId } : { requestingOrgId: ctx.orgId };
    const count = (tab?: string) =>
      db.testOrder.count({ where: { ...mine, ...(tab ? TABS[tab] : {}) } });
    const weekAgo = new Date(Date.now() - 7 * 24 * 3600_000);
    const [all, nw, inProgress, returned, submitted, signed, closed, week, recent] =
      await Promise.all([
        count(),
        count('new'),
        count('in_progress'),
        count('returned'),
        count('submitted'),
        count('signed'),
        count('closed'),
        db.resultSet.count({
          where: { status: 'SIGNED', signedAt: { gte: weekAgo }, testOrder: mine },
        }),
        db.resultSet.findMany({
          // One turnaround per order: its first signature is always version 1 (amendments are v2+).
          where: {
            version: 1,
            status: { in: ['SIGNED', 'SUPERSEDED'] },
            signedAt: { not: null },
            testOrder: mine,
          },
          orderBy: { signedAt: 'desc' },
          take: 50,
          select: { signedAt: true, testOrderId: true },
        }),
      ]);
    const hours = recent
      .map((r) => ((r.signedAt?.getTime() ?? 0) - uuidv7Time(r.testOrderId).getTime()) / 3600_000)
      .sort((a, b) => a - b);
    const mid = hours.length >> 1;
    const median =
      hours.length === 0
        ? null
        : hours.length % 2
          ? (hours[mid] ?? null)
          : ((hours[mid - 1] ?? 0) + (hours[mid] ?? 0)) / 2;
    return {
      tabs: {
        all,
        new: nw,
        in_progress: inProgress,
        returned,
        submitted,
        signed,
        closed,
      },
      signedThisWeek: week,
      medianTurnaroundH: median === null ? null : Math.round(median * 10) / 10,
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

export const resultSetGet = defineQuery({
  name: 'resultSet.get',
  roles: 'ANY_MEMBER',
  input: ResultSetGetInput,
  output: ResultSetDTO,
  describe: {
    en: 'Show the results of a test order (the requester sees signed versions only)',
    hi: 'टेस्ट ऑर्डर के परिणाम दिखाएँ (अनुरोधकर्ता केवल हस्ताक्षरित संस्करण देखता है)',
    mr: 'चाचणी ऑर्डरचे निकाल दाखवा (विनंतीकर्त्याला फक्त स्वाक्षरी झालेल्या आवृत्त्या)',
  },
  handler: async (ctx, input, db) => {
    const order = await db.testOrder.findUnique({
      where: { id: input.testOrderId },
      select: { labOrgId: true, requestingOrgId: true },
    });
    if (!order || (order.labOrgId !== ctx.orgId && order.requestingOrgId !== ctx.orgId)) {
      throw new AppError('E_NOT_FOUND', { message: 'Test order not found.' });
    }
    // Drafts, submissions and returns are internal to the lab (SDD §4.4).
    const visible: Prisma.ResultSetWhereInput =
      order.labOrgId === ctx.orgId ? {} : { status: { in: ['SIGNED', 'SUPERSEDED'] } };
    const rs = await db.resultSet.findFirst({
      where: {
        testOrderId: input.testOrderId,
        ...visible,
        ...(input.version !== undefined && { version: input.version }),
        ...(input.version === undefined && order.labOrgId !== ctx.orgId && { status: 'SIGNED' }),
      },
      orderBy: { version: 'desc' },
      include: resultSetInclude,
    });
    if (!rs) throw new AppError('E_NOT_FOUND', { message: 'No results to show yet.' });
    return toResultSetDTO(rs, ctx.orgId);
  },
  copilot: { expose: true },
});

const toEvalResult = (r: ResultSetDTO['results'][number]): EvalResult => ({
  parameterId: r.parameterId,
  valueNum: r.valueNum,
  valueText: r.valueText,
  unit: r.unit,
  method: r.method,
  lod: r.lod,
  loq: r.loq,
  notTested: r.notTested,
});

export const resultSetEvaluate = defineQuery({
  name: 'resultSet.evaluate',
  roles: 'ANY_MEMBER',
  input: ResultSetEvaluateInput,
  output: EvaluationDTO,
  describe: {
    en: 'Evaluate results against the test order’s pinned spec version: PASS, FAIL or INCOMPLETE per parameter',
    hi: 'परिणामों को टेस्ट ऑर्डर के पिन किए गए स्पेक संस्करण से जाँचें: हर पैरामीटर पर PASS, FAIL या INCOMPLETE',
    mr: 'निकाल चाचणी ऑर्डरच्या पिन केलेल्या स्पेक आवृत्तीशी तपासा: प्रत्येक घटकासाठी PASS, FAIL किंवा INCOMPLETE',
  },
  handler: async (ctx, input, db) => {
    // Find the order (directly, or through the result set) and check the viewer is a party to it.
    const set =
      'resultSetId' in input
        ? await db.resultSet.findUnique({
            where: { id: input.resultSetId },
            include: resultSetInclude,
          })
        : null;
    const testOrderId = 'resultSetId' in input ? set?.testOrderId : input.testOrderId;
    const order = testOrderId
      ? await db.testOrder.findUnique({ where: { id: testOrderId }, include: testOrderInclude })
      : null;
    if (!order || (order.labOrgId !== ctx.orgId && order.requestingOrgId !== ctx.orgId)) {
      throw new AppError('E_NOT_FOUND', { message: 'Test order not found.' });
    }
    const isLab = order.labOrgId === ctx.orgId;
    // R9: always the version pinned on the order, never the spec's current one.
    const pinned = toTestOrderDTO(order, ctx.orgId).spec;
    const spec = {
      specVersionId: pinned.id,
      version: pinned.version,
      parameters: pinned.parameters.map((p) => ({ ...p })),
    };

    if ('draft' in input) {
      if (!isLab)
        throw new AppError('E_FORBIDDEN', { message: 'Only the lab can preview draft results.' });
      const draft: EvalResult[] = input.draft.map((r) => ({
        parameterId: r.parameterId,
        valueNum: r.valueNum ?? null,
        valueText: r.valueText ?? null,
        unit: r.unit,
        method: r.method,
        lod: r.lod ?? null,
        loq: r.loq ?? null,
        notTested: r.notTested,
      }));
      return {
        ...evaluate(spec, draft),
        specVersion: pinned.version,
        resultSetId: null,
        resultSetVersion: null,
        source: 'DRAFT_PREVIEW' as const,
      };
    }

    let rs = set;
    if (!rs) {
      rs = await db.resultSet.findFirst({
        where: { testOrderId: order.id, status: 'SIGNED' },
        orderBy: { version: 'desc' },
        include: resultSetInclude,
      });
      if (!rs) throw new AppError('E_NOT_FOUND', { message: 'No signed results yet.' });
    } else if (!isLab && rs.status !== 'SIGNED' && rs.status !== 'SUPERSEDED') {
      // Drafts and submissions stay inside the lab (SDD §4.4).
      throw new AppError('E_NOT_FOUND', { message: 'Result set not found.' });
    }
    const dto = toResultSetDTO(rs, ctx.orgId);
    return {
      ...evaluate(spec, dto.results.map(toEvalResult)),
      specVersion: pinned.version,
      resultSetId: rs.id,
      resultSetVersion: rs.version,
      source: 'resultSetId' in input ? ('RESULT_SET' as const) : ('SIGNED' as const),
    };
  },
  copilot: { expose: true },
});
