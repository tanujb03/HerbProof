import { describe, expect, it } from 'vitest';

import {
  InviteAccountForm,
  LoginForm,
  orgTypeToKinds,
  passwordScore,
  ResetForm,
  safeNextPath,
  SignupForm,
} from './auth.js';

describe('passwordScore', () => {
  it.each([
    ['', 0],
    ['abc', 1],
    ['abcdefghijkl', 2],
    ['abcd1234', 2],
    ['abcdefgh1234', 3],
    ['abcdefgh12!!', 4],
    ['अश्वगंधा1234!', 4],
  ])('%s → %i', (pw, score) => {
    expect(passwordScore(pw)).toBe(score);
  });
});

describe('auth forms', () => {
  it('uses message keys for errors', () => {
    const r = SignupForm.safeParse({
      name: 'A',
      email: 'nope',
      password: 'short',
      orgName: 'X',
      orgType: 'LAB',
    });
    expect(r.success).toBe(false);
    const msgs = r.error?.issues.map((i) => `${String(i.path[0])}:${i.message}`);
    expect(msgs).toEqual(['email:email', 'password:passwordShort']);
  });

  it('accepts a valid login and trims the email', () => {
    expect(LoginForm.parse({ email: ' a@b.co ', password: 'x' }).email).toBe('a@b.co');
  });

  it('requires matching passwords on reset', () => {
    const r = ResetForm.safeParse({ password: 'abcdefgh12!!', confirm: 'abcdefgh12!?' });
    expect(r.error?.issues[0]?.message).toBe('passwordMismatch');
  });

  it('maps org types onto API kinds', () => {
    expect(orgTypeToKinds('AGGREGATOR')).toEqual(['PROCESSOR']);
    expect(orgTypeToKinds('COLLECTOR_GROUP')).toEqual(['COLLECTOR']);
  });
});

describe('InviteAccountForm', () => {
  it('needs a name and a 12+ password for a new account, only a password for an existing one', () => {
    const base = { email: 'a@b.co', name: '', password: 'x' };
    const msgs = (v: object) =>
      InviteAccountForm.safeParse(v).error?.issues.map((i) => i.message) ?? [];
    expect(msgs({ ...base, mode: 'new' })).toEqual(['required', 'passwordShort']);
    expect(msgs({ ...base, mode: 'existing' })).toEqual([]);
  });
});

describe('safeNextPath', () => {
  it.each([
    [null, '/app'],
    ['/app/lots', '/app/lots'],
    ['//evil.com', '/app'],
    ['https://evil.com', '/app'],
    ['/\\evil.com', '/app'],
    ['/\t/evil.com', '/app'],
    ['/\n/evil.com', '/app'],
    ['/app/lots?tab=qa', '/app/lots?tab=qa'],
  ])('%s → %s', (next, out) => {
    expect(safeNextPath(next)).toBe(out);
  });
});
