// Auth form schemas (screens 03, 04; P57). Better Auth runs the requests; these schemas validate the
// forms on the client. Error messages are message keys (`auth.errors.<key>` in the web catalogues),
// so the same schema serves en/hi/mr.
import { z } from 'zod';

import { OrgKind } from '../enums.js';

export const PASSWORD_MIN = 12;

/** Sign-up "Org type" choices (screen 03). An aggregator works the processor flows in HerbProof. */
export const ORG_TYPES = [
  'COLLECTOR_GROUP',
  'AGGREGATOR',
  'PROCESSOR',
  'LAB',
  'MANUFACTURER',
] as const;
export type OrgType = (typeof ORG_TYPES)[number];

const ORG_TYPE_KINDS: Record<OrgType, OrgKind> = {
  COLLECTOR_GROUP: OrgKind.COLLECTOR,
  AGGREGATOR: OrgKind.PROCESSOR,
  PROCESSOR: OrgKind.PROCESSOR,
  LAB: OrgKind.LAB,
  MANUFACTURER: OrgKind.MANUFACTURER,
};

export function orgTypeToKinds(type: OrgType): OrgKind[] {
  return [ORG_TYPE_KINDS[type]];
}

const email = z
  .string()
  .trim()
  .pipe(z.email({ error: 'email' }))
  .pipe(z.string().max(254));
const newPassword = z.string().min(PASSWORD_MIN, { error: 'passwordShort' }).max(128);
const required = (max: number) =>
  z.string().trim().min(1, { error: 'required' }).max(max, { error: 'tooLong' });

export const LoginForm = z.object({
  email,
  password: z.string().min(1, { error: 'required' }).max(128),
});

export const SignupForm = z.object({
  name: required(80),
  email,
  password: newPassword,
  orgName: required(120),
  orgType: z.enum(ORG_TYPES, { error: 'required' }),
});

export const ForgotForm = z.object({ email });

export const ResetForm = z
  .object({ password: newPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { error: 'passwordMismatch', path: ['confirm'] });

/** Invite accept when signed out: a new account (name + password) or an existing one (password). */
export const InviteAccountForm = z
  .object({
    mode: z.enum(['new', 'existing']),
    email,
    name: z.string().trim().max(80, { error: 'tooLong' }),
    password: z.string().max(128),
  })
  .superRefine((v, ctx) => {
    if (v.mode === 'new' && v.name.length === 0)
      ctx.addIssue({ code: 'custom', path: ['name'], message: 'required' });
    if (v.mode === 'new' && v.password.length < PASSWORD_MIN)
      ctx.addIssue({ code: 'custom', path: ['password'], message: 'passwordShort' });
    if (v.mode === 'existing' && v.password.length === 0)
      ctx.addIssue({ code: 'custom', path: ['password'], message: 'required' });
  });

/**
 * Password meter (screen 03 §2): 4 segments. zxcvbn is too heavy, so the rule is:
 * 0 empty · 1 anything · 2 twelve+ characters, or eight+ with two classes · 3 twelve+ with two
 * classes · 4 twelve+ with letters, numbers and symbols.
 */
export function passwordScore(password: string): 0 | 1 | 2 | 3 | 4 {
  if (password.length === 0) return 0;
  const classes =
    Number(/\p{L}/u.test(password)) +
    Number(/\p{N}/u.test(password)) +
    Number(/[^\p{L}\p{N}\s]/u.test(password));
  const long = password.length >= PASSWORD_MIN;
  if (long && classes >= 3) return 4;
  if (long && classes >= 2) return 3;
  if (long || (password.length >= 8 && classes >= 2)) return 2;
  return 1;
}

/** `?next=` after sign-in: only same-site paths (never `//host` or a scheme). */
export function safeNextPath(next: string | null | undefined, fallback = '/app'): string {
  // Browsers drop tab/newline and treat "\\" as "/" in URLs, so `/\t/evil.com` would become
  // `//evil.com`: refuse control characters and backslashes outright.
  if (
    !next ||
    !next.startsWith('/') ||
    next.startsWith('//') ||
    // eslint-disable-next-line no-control-regex -- control characters are exactly what this rejects
    /[\u0000-\u001F\u007F\\]/.test(next)
  )
    return fallback;
  return next;
}
