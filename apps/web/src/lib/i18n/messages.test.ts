import { describe, expect, it } from 'vitest';

import en from '@/messages/en.json';
import hi from '@/messages/hi.json';
import mr from '@/messages/mr.json';

import { LOCALISED_NAMESPACES, mergeMessages } from './messages';

type Tree = { [k: string]: string | Tree };

function leaves(t: Tree, p = ''): [string, string][] {
  return Object.entries(t).flatMap(([k, v]) =>
    typeof v === 'string' ? [[p + k, v] as [string, string]] : leaves(v, `${p}${k}.`),
  );
}
// `{name}` or `{name, plural …}`; plural branch text such as `one {DERIVED …}` is not an argument.
const args = (s: string) =>
  [...new Set([...s.matchAll(/\{(\w+)\s*[,}]/g)].map((m) => m[1]))].sort();
const tags = (s: string) => [...s.matchAll(/<\/?(\w+)>/g)].map((m) => m[0]).sort();

const EN = new Map(leaves(en));
// तपास as the noun "investigation" and its case forms; not the verb तपासा / तपासले / तपासणी.
const TAPAS_NOUN = /(?<![\u0900-\u097F])तपास(?:ा(?:त|च[ाीे]|ला|ने|साठी|ं[चत]\S*))?(?![\u0900-\u097F])/;

describe.each([
  ['hi', hi as Tree],
  ['mr', mr as Tree],
])('%s catalogue', (_loc, cat) => {
  const own = new Map(leaves(cat));

  it('has no key that English lacks', () => {
    expect([...own.keys()].filter((k) => !EN.has(k))).toEqual([]);
  });

  it('translates the field-role namespaces completely', () => {
    const missing = [...EN.keys()].filter(
      (k) =>
        (LOCALISED_NAMESPACES as readonly string[]).includes(k.split('.')[0] ?? '') && !own.has(k),
    );
    expect(missing).toEqual([]);
  });

  it('keeps every placeholder and tag of the English string', () => {
    const bad = [...own].filter(([k, v]) => {
      const e = EN.get(k) ?? '';
      return args(v).join() !== args(e).join() || tags(v).join() !== tags(e).join();
    });
    expect(bad.map(([k]) => k)).toEqual([]);
  });
});

describe('all catalogues', () => {
  it('use no "." inside a key (next-intl reads it as nesting and refuses the catalogue)', () => {
    const dotted = (t: Tree, p = ''): string[] =>
      Object.entries(t).flatMap(([k, v]) => [
        ...(k.includes('.') ? [p + k] : []),
        ...(typeof v === 'string' ? [] : dotted(v, `${p}${k}/`)),
      ]);
    expect([en, hi, mr].flatMap((c) => dotted(c as Tree))).toEqual([]);
  });

  it('never use ICU "#" (it would print Devanagari digits in Marathi); counts arrive as {n}', () => {
    const withHash = [en, hi, mr]
      .flatMap((c) => leaves(c as Tree))
      .filter(([, v]) => /[{,]\s*#|\s#\s|\{#/.test(v) || / # /.test(v));
    expect(withHash).toEqual([]);
  });

  it('use none of the words the glossary bans (REVIEW.md, 09b and 09c review notes)', () => {
    // A banned word starts a Devanagari word; inflected forms count too (प्रयोगशाळेत, साहित्याचा).
    // तपास is banned as the noun "investigation" (also तपासात, तपासाचा …) but not as the verb
    // "check" (तपासा, तपासले, तपासणी), which the glossary keeps.
    const notAfterLetter = '(?<![\\u0900-\\u097F])';
    const banned: [string, RegExp][] = [
      ['प्रयोगशाळा (lab: लॅब)', new RegExp(`${notAfterLetter}प्रयोगशाळ`)],
      ['साहित्य (material: सामग्री / कच्चा माल)', new RegExp(`${notAfterLetter}साहित्य`)],
      ['निपटान / निपटारा (disposition)', new RegExp(`${notAfterLetter}निपट(?:ान|ार)`)],
      ['सेवानिवृत्त / निवृत्त (retired spec: बंद)', new RegExp(`${notAfterLetter}(?:सेवा)?निवृत्त`)],
      ['तपास (investigation: जाँच / चौकशी)', TAPAS_NOUN],
    ];
    const hits = [hi, mr].flatMap((c) =>
      leaves(c as Tree).flatMap(([k, v]) =>
        banned.filter(([, re]) => re.test(v)).map(([w]) => `${k}: ${w}`),
      ),
    );
    expect(hits).toEqual([]);
  });

  it('the banned-word check catches inflections and spares the verb "check"', () => {
    const re = TAPAS_NOUN;
    expect(['तपास सुरू', 'तपासात आहे', 'तपासाचा अहवाल'].every((s) => re.test(s))).toBe(true);
    expect(['तपासा', 'तपासले आहे', 'तपासणी'].some((s) => re.test(s))).toBe(false);
  });

  it('mergeMessages falls back to English for missing keys', () => {
    const merged = mergeMessages({ a: { x: 'X', y: 'Y' }, b: 'B' }, { a: { x: 'एक्स' } });
    expect(merged).toEqual({ a: { x: 'एक्स', y: 'Y' }, b: 'B' });
  });
});
