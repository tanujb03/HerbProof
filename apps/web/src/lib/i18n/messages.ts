// Message loading (P54): Hindi and Marathi cover the field-role screens (SDD §16.5); any key they
// lack falls back to English, so a missing translation shows English instead of breaking the page.
type Tree = { [key: string]: string | Tree };

export function mergeMessages<T extends Tree>(base: T, override: Tree): T {
  const out: Tree = { ...base };
  for (const [k, v] of Object.entries(override)) {
    const b = out[k];
    out[k] = typeof v === 'object' && typeof b === 'object' ? mergeMessages(b, v) : v;
  }
  return out as T;
}

/** Namespaces Hindi and Marathi must translate completely (the catalogue test enforces it). */
export const LOCALISED_NAMESPACES = [
  'shell',
  'mywork',
  'lots',
  'ops',
  'transfers',
  'copilot',
  'passport',
  'errors',
  'states',
  'status',
  'theme',
  'common',
  'evidence',
  'chip',
  'qty',
  'massBalance',
  'disposition',
  // Chapter 09c screens (lab, QA, trace, catalog, records, settings) are fully translated too.
  'lab',
  'qa',
  'trace',
  'lineage',
  'catalog',
  'records',
  'settings',
  'evalTable',
  'dataTable',
] as const;
