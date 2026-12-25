// Copilot tools come only from the command registry (SDD §15.5, P74, R10, R11).
// - Every query and command with `copilot.expose` whose roles intersect the user's roles (R10).
// - Name `<module>_<action>` (`transfer.dispatch` → `transfer_dispatch`); JSON schema from zod.
// - Description = `describe[locale]` + a tier note.
// - RESERVED commands are never callable: they become `prepare_<name>` tools that return a link to
//   a prefilled human screen (R11). Plus two server tools: help_search and resolve_lot.
import { z } from 'zod';

import { listCommands, listQueries } from '../../core/command/registry.js';

import type {
  AnyCommandDef,
  AnyQueryDef,
  Ctx,
  Locale,
  Tier,
} from '../../core/command/types.js';
import type { Role } from '@herbproof/shared';

export type ToolKind = 'query' | 'command' | 'prepare' | 'help' | 'resolve';

export interface JsonSchema {
  type?: string;
  description?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  enum?: (string | number)[];
  format?: string;
  nullable?: boolean;
  minimum?: number;
  maximum?: number;
  minItems?: number;
  maxItems?: number;
}

export interface CopilotTool {
  /** The model-facing name (`transfer_dispatch`, `prepare_resultset_sign`, `help_search`). */
  name: string;
  description: string;
  parameters: JsonSchema;
  kind: ToolKind;
  tier: Tier;
  /** The registry name it runs (queries, commands) or prepares (RESERVED). */
  target?: string;
}

/** `resultSet.sign` → `resultset_sign`. Registry names never collide (registry.ts), nor do these. */
export const toolName = (registryName: string): string =>
  registryName.replace(/\./g, '_').toLowerCase();

const TIER_NOTE: Record<Locale, Record<'DRAFT' | 'WRITE' | 'RESERVED', string>> = {
  en: {
    DRAFT: 'Saves a draft only.',
    WRITE: 'Writes data. The user must confirm.',
    RESERVED: 'Human-only: returns a link to a prefilled screen.',
  },
  hi: {
    DRAFT: 'केवल ड्राफ़्ट सहेजता है।',
    WRITE: 'डेटा लिखता है। उपयोगकर्ता को पुष्टि करनी होगी।',
    RESERVED: 'केवल व्यक्ति: पहले से भरी स्क्रीन का लिंक देता है।',
  },
  mr: {
    DRAFT: 'फक्त ड्राफ्ट जतन करते.',
    WRITE: 'डेटा लिहिते. वापरकर्त्याने पुष्टी करणे आवश्यक आहे.',
    RESERVED: 'फक्त व्यक्ती: आधीच भरलेल्या स्क्रीनची लिंक देते.',
  },
};

const allowed = (roles: Role[] | 'ANY_MEMBER', have: readonly Role[]) =>
  roles === 'ANY_MEMBER' || roles.some((r) => have.includes(r));

const KEEP = new Set([
  'type',
  'description',
  'properties',
  'required',
  'items',
  'enum',
  'format',
  'minimum',
  'maximum',
  'minItems',
  'maxItems',
]);

/**
 * Gemini accepts an OpenAPI-style subset of JSON Schema. Keep that subset: `anyOf [X, null]` → X
 * nullable, other unions → their first object branch, `const` → a one-value enum; drop the rest
 * ($schema, additionalProperties, pattern, defaults …). The runner validates the real zod schema.
 */
export function toGeminiSchema(node: unknown): JsonSchema {
  if (node === null || typeof node !== 'object') return { type: 'string' };
  const n = node as Record<string, unknown>;
  const union = (n.anyOf ?? n.oneOf) as unknown[] | undefined;
  if (Array.isArray(union)) {
    const branches = union.filter(
      (b) => !(typeof b === 'object' && b !== null && (b as { type?: unknown }).type === 'null'),
    );
    const first = toGeminiSchema(branches[0] ?? { type: 'string' });
    return branches.length < union.length ? { ...first, nullable: true } : first;
  }
  const out: JsonSchema = {};
  for (const [k, v] of Object.entries(n)) {
    if (!KEEP.has(k)) continue;
    if (k === 'properties' && v && typeof v === 'object') {
      out.properties = Object.fromEntries(
        Object.entries(v as Record<string, unknown>).map(([p, s]) => [p, toGeminiSchema(s)]),
      );
    } else if (k === 'items') out.items = toGeminiSchema(v);
    else if (k === 'type' && Array.isArray(v)) {
      const types = (v as string[]).filter((t) => t !== 'null');
      out.type = types[0] ?? 'string';
      if (types.length < v.length) out.nullable = true;
    } else (out as Record<string, unknown>)[k] = v;
  }
  if ('const' in n) out.enum = [n.const as string];
  if (!out.type) out.type = out.properties ? 'object' : 'string';
  if (out.type === 'object' && !out.properties) out.properties = {};
  return out;
}

const schemaOf = (input: z.ZodType): JsonSchema =>
  toGeminiSchema(z.toJSONSchema(input, { io: 'input', unrepresentable: 'any' }));

function described(def: AnyQueryDef | AnyCommandDef, locale: Locale, note?: string): string {
  const text = def.describe[locale] || def.describe.en;
  return note ? `${text} ${note}` : text;
}

const HELP: CopilotTool = {
  name: 'help_search',
  description:
    'Search the HerbProof help articles (lots, mass balance, transfers, lab, QA, recall, passports, sandbox, voice, limits). Use for "how do I…" and "what is…" questions.',
  parameters: {
    type: 'object',
    properties: { query: { type: 'string', description: 'The question, in any language.' } },
    required: ['query'],
  },
  kind: 'help',
  tier: 'READ',
};

const RESOLVE: CopilotTool = {
  name: 'resolve_lot',
  description:
    'Find lots the user can see from loose text: a code typed any way ("pwd 01 a" → PWD-01A) or a material name. Returns up to 5 candidates. If more than one comes back, ask the user to choose.',
  parameters: {
    type: 'object',
    properties: { text: { type: 'string', description: 'What the user called the lot.' } },
    required: ['text'],
  },
  kind: 'resolve',
  tier: 'READ',
};

/** The tools this user may see in this org, in a stable order. */
export function buildTools(ctx: Pick<Ctx, 'roles'> & { user: { locale: Locale } }): CopilotTool[] {
  const locale = ctx.user.locale;
  const tools: CopilotTool[] = [];
  for (const q of listQueries()) {
    if (!q.copilot?.expose || !allowed(q.roles, ctx.roles)) continue;
    tools.push({
      name: toolName(q.name),
      description: described(q, locale),
      parameters: schemaOf(q.input),
      kind: 'query',
      tier: 'READ',
      target: q.name,
    });
  }
  for (const c of listCommands()) {
    // USER-scoped commands (create an org, accept an invite) are not the Copilot's to run.
    if (!c.copilot?.expose || (c.scope ?? 'ORG') !== 'ORG' || !allowed(c.roles, ctx.roles)) continue;
    const reserved = c.tier === 'RESERVED';
    tools.push({
      name: reserved ? `prepare_${toolName(c.name)}` : toolName(c.name),
      description: described(c, locale, TIER_NOTE[locale][c.tier]),
      parameters: schemaOf(c.input),
      kind: reserved ? 'prepare' : 'command',
      tier: c.tier,
      target: c.name,
    });
  }
  tools.push(HELP, RESOLVE);
  return tools.sort((a, b) => (a.name < b.name ? -1 : 1));
}
