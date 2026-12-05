// Validated API environment (SDD §21). Parsed once at boot; the app never reads process.env directly.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { z } from 'zod';

// Local development keeps one `.env` at the repo root (src/config → ../../../../ in src and dist).
// Values already set in the process environment win, as with `node --env-file`.
const rootEnvFile = fileURLToPath(new URL('../../../../.env', import.meta.url));
if (existsSync(rootEnvFile)) {
  process.loadEnvFile(rootEnvFile);
}

/** `.env` files leave unset keys as `KEY=`; treat empty strings as "not provided". */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    schema.optional(),
  );

const withDefault = <T extends z.ZodType>(schema: T, fallback: z.input<T>) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    schema.default(fallback as never),
  );

const booleanString = z.enum(['true', 'false']).transform((v) => v === 'true');

const EnvSchema = z
  .object({
    NODE_ENV: withDefault(z.enum(['development', 'test', 'production']), 'development'),
    PORT: withDefault(z.coerce.number().int().min(1).max(65_535), 4000),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    DATABASE_URL_TEST: optional(z.url({ protocol: /^postgres(ql)?$/ })),
    /** Neon direct (non-pooled) URL for migrations; the app itself uses the pooled DATABASE_URL. */
    DIRECT_URL: optional(z.url({ protocol: /^postgres(ql)?$/ })),
    APP_ORIGIN: withDefault(z.url(), 'http://localhost:3000'),
    BETTER_AUTH_SECRET: optional(z.string().min(32)),
    BETTER_AUTH_URL: withDefault(z.url(), 'http://localhost:3000'),
    COPILOT_CONFIRM_SECRET: optional(z.string().min(32)),
    LLM_PRIMARY: withDefault(z.enum(['gemini']), 'gemini'),
    // Free-tier model on the owner's AI Studio project (ADR-0006): gemini-3.5-flash-lite, RPD 500.
    LLM_MODEL: withDefault(z.string().min(1), 'gemini-3.5-flash-lite'),
    GOOGLE_API_KEY: optional(z.string()),
    LLM_FALLBACK: optional(z.string()),
    LLM_FALLBACK_API_KEY: optional(z.string()),
    STORAGE_DRIVER: withDefault(z.enum(['postgres', 's3']), 'postgres'),
    // Evidence storage budget (Neon free = 1 GB total; ADR-0006). Whole MB.
    EVIDENCE_TOTAL_BUDGET_MB: withDefault(z.coerce.number().int().positive(), 400),
    EVIDENCE_ORG_QUOTA_MB: withDefault(z.coerce.number().int().positive(), 50),
    EVIDENCE_SANDBOX_POOL_MB: withDefault(z.coerce.number().int().positive(), 100),
    S3_ENDPOINT: optional(z.url()),
    S3_KEY: optional(z.string()),
    S3_SECRET: optional(z.string()),
    S3_BUCKET: optional(z.string()),
    // ≈80% of the model's free-tier RPD (500), per project (SDD §15.10, ADR-0006).
    COPILOT_GLOBAL_DAILY_CAP: withDefault(z.coerce.number().int().positive(), 400),
    SARVAM_API_KEY: optional(z.string()),
    SANDBOX_ENABLED: withDefault(booleanString, 'true'),
    LOG_LEVEL: withDefault(
      z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']),
      'info',
    ),
  })
  .superRefine((e, ctx) => {
    if (e.NODE_ENV === 'production') {
      for (const key of ['BETTER_AUTH_SECRET', 'COPILOT_CONFIRM_SECRET'] as const) {
        if (!e[key])
          ctx.addIssue({ code: 'custom', path: [key], message: 'required in production' });
      }
    }
    if (e.STORAGE_DRIVER === 's3') {
      for (const key of ['S3_ENDPOINT', 'S3_KEY', 'S3_SECRET', 'S3_BUCKET'] as const) {
        if (!e[key])
          ctx.addIssue({ code: 'custom', path: [key], message: 'required when STORAGE_DRIVER=s3' });
      }
    }
    if (e.LLM_FALLBACK && !e.LLM_FALLBACK_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['LLM_FALLBACK_API_KEY'],
        message: 'required when LLM_FALLBACK is set',
      });
    }
  });

export type Env = z.infer<typeof EnvSchema>;

/** Pure parse, exported so tests can check the rules without exiting the process. */
export function parseEnv(source: NodeJS.ProcessEnv) {
  return EnvSchema.safeParse(source);
}

function loadEnv(): Readonly<Env> {
  const result = parseEnv(process.env);
  if (!result.success) {
    // Never print values: only key names and what is wrong with them.
    const rows = result.error.issues.map((issue) => ({
      key: issue.path.join('.') || '(root)',
      problem: issue.message,
    }));
    console.error('Invalid or missing API environment variables:');
    console.table(rows);
    process.exit(1);
  }
  return Object.freeze(result.data);
}

export const env = loadEnv();
