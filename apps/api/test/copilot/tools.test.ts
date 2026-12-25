// P74 (R10, R11): Copilot tools come only from the registry, filtered by the user's roles;
// RESERVED commands exist only as prepare_* tools; help_search and resolve_lot.
import { describe, expect, it } from 'vitest';

import '../../src/modules/index.js';
import { buildTools, toGeminiSchema, toolName } from '../../src/copilot/tools/fromRegistry.js';
import { Bm25, helpSearch, loadHelp } from '../../src/copilot/tools/help.js';
import { rank, resolveLot, squash } from '../../src/copilot/tools/resolveLot.js';
import { listCommands } from '../../src/core/command/registry.js';
import { prisma } from '../../src/db/prisma.js';
import { ctxOf, lot, material, newOrg } from '../helpers/world.js';

import type { Role } from '@herbproof/shared';

const tools = (roles: Role[], locale: 'en' | 'hi' | 'mr' = 'en') =>
  buildTools({ roles, user: { locale } });
const names = (roles: Role[]) => tools(roles).map((t) => t.name);

describe('buildTools (R10, R11)', () => {
  it('a signatory gets prepare_resultset_sign, never resultset_sign; a technician gets neither (R10)', () => {
    expect(names(['LAB_SIGNATORY'])).toContain('prepare_resultset_sign');
    expect(names(['LAB_SIGNATORY'])).not.toContain('resultset_sign');
    expect(names(['LAB_TECH'])).not.toContain('resultset_sign');
    expect(names(['LAB_TECH'])).not.toContain('prepare_resultset_sign');
  });

  it('no RESERVED command is ever a callable tool, for any role', () => {
    const all: Role[] = [
      'COLLECTOR',
      'PROCESSOR',
      'LAB_TECH',
      'LAB_SIGNATORY',
      'QA_MANAGER',
      'ORG_ADMIN',
    ];
    const reserved = listCommands().filter((c) => c.tier === 'RESERVED');
    expect(reserved.map((c) => c.name).sort()).toEqual([
      'lot.recall',
      'qa.decide',
      'qa.rejectQuarantine',
      'qa.releaseQuarantine',
      'resultSet.sign',
      'specVersion.approve',
    ]);
    const t = tools(all);
    for (const c of reserved) {
      expect(t.some((x) => x.name === toolName(c.name))).toBe(false);
      const prep = t.find((x) => x.name === `prepare_${toolName(c.name)}`);
      expect(prep?.kind).toBe('prepare');
    }
  });

  it('tools follow the roles: a collector gets no QA or lab command', () => {
    const n = names(['COLLECTOR']);
    // Parity with the person (R10): QA reads are ANY_MEMBER over HTTP too; no QA command is.
    const qa = tools(['COLLECTOR']).filter((t) => /^(prepare_)?qa_/.test(t.name));
    expect(qa.every((t) => t.kind === 'query')).toBe(true);
    expect(names(['QA_MANAGER'])).toContain('qa_openreview');
    // Result-set reads are ANY_MEMBER (record-level checks in the handler); no lab command is.
    const lab = tools(['COLLECTOR']).filter((t) => t.name.startsWith('resultset_'));
    expect(lab.every((t) => t.kind === 'query')).toBe(true);
    expect(n).toEqual(expect.arrayContaining(['help_search', 'resolve_lot']));
    // Unexposed commands never appear (evidence uploads are the human's).
    for (const c of listCommands().filter((x) => x.copilot?.expose !== true)) {
      expect(names(['COLLECTOR', 'PROCESSOR', 'QA_MANAGER', 'ORG_ADMIN'])).not.toContain(
        toolName(c.name),
      );
    }
  });

  it('names are unique, descriptions carry the tier note in the user language, schemas are Gemini-safe', () => {
    const all = tools(['PROCESSOR', 'QA_MANAGER', 'LAB_SIGNATORY', 'ORG_ADMIN']);
    expect(new Set(all.map((t) => t.name)).size).toBe(all.length);
    const write = all.find((t) => t.tier === 'WRITE');
    expect(write?.description).toContain('Writes data. The user must confirm.');
    expect(all.find((t) => t.kind === 'prepare')?.description).toContain('Human-only');
    const hi = tools(['PROCESSOR'], 'hi').find((t) => t.tier === 'WRITE');
    expect(hi?.description).toContain('पुष्टि');
    const json = JSON.stringify(all.map((t) => t.parameters));
    expect(json).not.toMatch(/"\$schema"|additionalProperties|"anyOf"|"oneOf"|"const"/);
    for (const t of all) expect(t.parameters.type).toBe('object');
  });

  it('toGeminiSchema: nullable unions, const as enum, unknown keys dropped', () => {
    expect(
      toGeminiSchema({
        type: 'object',
        additionalProperties: false,
        properties: {
          a: { anyOf: [{ type: 'string', pattern: 'x' }, { type: 'null' }] },
          b: { const: 'ONLY' },
          c: { type: ['integer', 'null'], minimum: 1 },
        },
        required: ['b'],
      }),
    ).toEqual({
      type: 'object',
      properties: {
        a: { type: 'string', nullable: true },
        b: { type: 'string', enum: ['ONLY'] },
        c: { type: 'integer', nullable: true, minimum: 1 },
      },
      required: ['b'],
    });
  });
});

describe('help_search (BM25)', () => {
  it('has the 12 articles', () => {
    expect(loadHelp().map((d) => d.slug)).toEqual([
      'free-tier-limits',
      'investigations-vs-recall',
      'losses',
      'lots',
      'mass-balance',
      'passports',
      'qa-decisions',
      'samples-and-test-orders',
      'sandbox',
      'transfers',
      'two-keys-signing',
      'voice-privacy',
    ]);
  });

  it.each([
    ['How does two keys signing work?', 'two-keys-signing'],
    ['what is mass balance', 'mass-balance'],
    ['can I send only part of a lot to a partner', 'transfers'],
    ['difference between an investigation and a recall', 'investigations-vs-recall'],
    ['does the passport show raw test values', 'passports'],
    ['is my voice audio stored', 'voice-privacy'],
    ['why did the copilot stop, daily limit', 'free-tier-limits'],
  ])('%s → %s', (q, slug) => {
    expect(helpSearch(q)[0]?.slug).toBe(slug);
  });

  it('nothing matches → no hits; scores rank term frequency', () => {
    expect(helpSearch('zzzz qqqq')).toEqual([]);
    const idx = new Bm25([
      { slug: 'a', title: 'Apples', body: 'apple apple apple' },
      { slug: 'b', title: 'Pears', body: 'apple once' },
    ]);
    expect(idx.search('apple').map((h) => h.slug)).toEqual(['a', 'b']);
  });
});

describe('resolve_lot', () => {
  it('matches codes typed or spoken any way, exact before prefix before contains', () => {
    expect(squash('pwd 01 a')).toBe('PWD01A');
    const lots = [
      { code: 'PWD-01A-Q', names: ['Withania somnifera'] },
      { code: 'PWD-01A', names: ['Withania somnifera'] },
      { code: 'XPWD-01A', names: [] },
      { code: 'COL-A-01', names: ['Withania somnifera', 'Ashwagandha'] },
    ];
    expect(rank('pwd 01 a', lots).map((r) => lots[r.index]?.code)).toEqual([
      'PWD-01A',
      'PWD-01A-Q',
      'XPWD-01A',
    ]);
    expect(rank('ashwagandha', lots).map((r) => lots[r.index]?.code)).toEqual(['COL-A-01']);
  });

  it('only the user’s own org’s lots, at most 5, with material, qty and holder (R12)', async () => {
    const a = await newOrg('Resolver');
    const b = await newOrg('Stranger');
    const m = await material();
    await prisma.material.update({ where: { id: m }, data: { commonNames: ['Ashwagandha'] } });
    for (let i = 0; i < 7; i++)
      await lot(a, m, 1_000n * BigInt(i + 1), { code: `RSV-${String(i)}A` });
    await lot(b, m, 5_000n, { code: 'RSV-9A' });
    const hits = await resolveLot(ctxOf(a), prisma, 'rsv');
    expect(hits).toHaveLength(5);
    expect(hits.some((h) => h.code === 'RSV-9A')).toBe(false);
    expect(await resolveLot(ctxOf(a), prisma, 'RSV 9 A')).toEqual([]);
    const one = await resolveLot(ctxOf(a), prisma, 'rsv-3a');
    expect(one[0]).toMatchObject({ code: 'RSV-3A', qtyKg: '4.000', holder: a.name });
    expect(one[0]?.material).toContain('Ashwagandha');
  });
});
