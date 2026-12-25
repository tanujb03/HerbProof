// help_search (SDD §15.5, P74): BM25 over knowledge/help/*.md, a small implementation with no deps.
// Articles are read once; each is one document (title + body). Results are data for the model, with
// the article slug so the answer can point to it.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface HelpDoc {
  slug: string;
  title: string;
  body: string;
}
export interface HelpHit {
  slug: string;
  title: string;
  excerpt: string;
  score: number;
}

const K1 = 1.2;
const B = 0.75;
const STOP = new Set(
  'a an and are as at be by can do does for from how i if in is it of on or the to what when where which who why with you your my me'.split(
    ' ',
  ),
);

/** Lower-case words (Latin and Devanagari letters and digits), stop words out, a light plural strip. */
export function tokens(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [])
    .filter((w) => !STOP.has(w) && w.length > 1)
    .map((w) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
}

export class Bm25 {
  private readonly docs: { doc: HelpDoc; tf: Map<string, number>; len: number }[];
  private readonly df = new Map<string, number>();
  private readonly avg: number;

  constructor(docs: HelpDoc[]) {
    this.docs = docs.map((doc) => {
      const words = tokens(`${doc.title} ${doc.title} ${doc.body}`); // the title counts twice
      const tf = new Map<string, number>();
      for (const w of words) tf.set(w, (tf.get(w) ?? 0) + 1);
      for (const w of tf.keys()) this.df.set(w, (this.df.get(w) ?? 0) + 1);
      return { doc, tf, len: words.length };
    });
    this.avg = this.docs.reduce((a, d) => a + d.len, 0) / Math.max(1, this.docs.length);
  }

  search(query: string, k = 3): HelpHit[] {
    const q = [...new Set(tokens(query))];
    const n = this.docs.length;
    return this.docs
      .map(({ doc, tf, len }) => {
        let score = 0;
        for (const w of q) {
          const f = tf.get(w) ?? 0;
          if (f === 0) continue;
          const df = this.df.get(w) ?? 0;
          const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
          score += (idf * f * (K1 + 1)) / (f + K1 * (1 - B + (B * len) / this.avg));
        }
        return { doc, score };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, k)
      .map(({ doc, score }) => ({
        slug: doc.slug,
        title: doc.title,
        excerpt: doc.body.length > 700 ? `${doc.body.slice(0, 700)}…` : doc.body,
        score: Math.round(score * 1000) / 1000,
      }));
  }
}

/** knowledge/help, found from this file in src (tsx) and in dist (the build) alike. */
function helpDir(): string {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 6; i++) {
    const candidate = join(dir, 'knowledge', 'help');
    if (existsSync(candidate)) return candidate;
    dir = dirname(dir);
  }
  throw new Error('knowledge/help not found');
}

export function loadHelp(dir: string = helpDir()): HelpDoc[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => {
      const text = readFileSync(join(dir, f), 'utf8').replace(/\r\n/g, '\n');
      const [first = '', ...rest] = text.split('\n');
      return { slug: f.replace(/\.md$/, ''), title: first.replace(/^#\s*/, ''), body: rest.join('\n').trim() };
    });
}

let index: Bm25 | null = null;
export function helpSearch(query: string, k = 3): HelpHit[] {
  index ??= new Bm25(loadHelp());
  return index.search(query, k);
}
