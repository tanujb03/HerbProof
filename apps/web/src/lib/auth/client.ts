'use client';

// Better Auth client (P57). Same-origin: Next rewrites /api/* to the API (SDD §6.2), so the auth
// cookies are first-party. Only the auth screens and the account menu use it; everything else goes
// through lib/api/client.ts.
import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({ basePath: '/api/auth' });

type Result = Promise<{ error: AuthFailure | null }>;

/** Typed wrappers: the Better Auth client's inferred return types are too loose for strict lint. */
export const auth = {
  signIn: (v: { email: string; password: string }): Result => authClient.signIn.email(v),
  signUp: (v: { name: string; email: string; password: string }): Result =>
    authClient.signUp.email(v),
};

export interface AuthFailure {
  status: number;
  code?: string | undefined;
  message?: string | undefined;
}

/** Map a Better Auth error (or a thrown fetch failure) to an `auth.errors.*` key. */
export function authErrorKey(
  error: AuthFailure | null | undefined,
  context: 'login' | 'signup' | 'other' = 'other',
): 'wrongCredentials' | 'rateLimited' | 'exists' | 'generic' | 'unreachable' {
  if (!error) return 'generic';
  if (error.status === 429) return 'rateLimited';
  if (error.status === 0 || error.status >= 500) return 'unreachable';
  if (context === 'login' && (error.status === 401 || error.code === 'INVALID_EMAIL_OR_PASSWORD'))
    return 'wrongCredentials';
  if (context === 'signup' && /ALREADY_EXISTS/.test(error.code ?? '')) return 'exists';
  return 'generic';
}
