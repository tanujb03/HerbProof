// Better Auth on Express 5 (SDD §7, §17).
import express from 'express';
import request from 'supertest';
import { v7 as uuidv7 } from 'uuid';
import { describe, expect, it } from 'vitest';

import { createApp } from '../src/app.js';
import { resetLogFields } from '../src/auth/betterAuth.js';
import { sessionMiddleware } from '../src/auth/session.js';
import { prisma } from '../src/db/prisma.js';

const ORIGIN = 'http://localhost:3000';
const PASSWORD = 'correct horse battery';
const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const uniqueEmail = () => `user-${uuidv7()}@test.local`;

function signUp(app: express.Express, email: string, extra: Record<string, unknown> = {}) {
  return request(app)
    .post('/api/auth/sign-up/email')
    .set('Origin', ORIGIN)
    .send({ name: 'Asha Collector', email, password: PASSWORD, ...extra });
}

function signIn(app: express.Express, email: string, password = PASSWORD) {
  return request(app)
    .post('/api/auth/sign-in/email')
    .set('Origin', ORIGIN)
    .send({ email, password });
}

function cookieHeader(res: request.Response): string {
  const raw = res.headers['set-cookie'] as unknown;
  const list = Array.isArray(raw) ? (raw as string[]) : [];
  return list.map((c) => c.split(';')[0]).join('; ');
}

describe('sign up → sign in → session', () => {
  it('creates a user with a uuidv7 id and returns the session via the cookie', async () => {
    const app = createApp();
    const email = uniqueEmail();

    const up = await signUp(app, email, { locale: 'hi' });
    expect(up.status).toBe(200);

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(user.id).toMatch(UUID_V7);
    expect(user.locale).toBe('hi');
    expect(user.voiceEnabled).toBe(true);

    const account = await prisma.account.findFirstOrThrow({ where: { userId: user.id } });
    expect(account.password).toBeTruthy();
    expect(account.password).not.toContain(PASSWORD); // stored hashed

    const inRes = await signIn(app, email);
    expect(inRes.status).toBe(200);
    const cookie = cookieHeader(inRes);
    expect(cookie).toContain('session_token');

    const session = await request(app).get('/api/auth/get-session').set('Cookie', cookie);
    expect(session.status).toBe(200);
    expect((session.body as { user: { email: string } }).user.email).toBe(email);
  });

  it('puts the signed-in user on req.ctx, and null without a cookie', async () => {
    const app = createApp();
    const email = uniqueEmail();
    await signUp(app, email);
    const cookie = cookieHeader(await signIn(app, email));

    const probe = express();
    probe.use(sessionMiddleware);
    probe.get('/ctx', (req, res) => {
      res.json(req.ctx);
    });

    const withCookie = await request(probe).get('/ctx').set('Cookie', cookie);
    expect(withCookie.body).toMatchObject({ user: { email, locale: 'en', voiceEnabled: true } });

    const anonymous = await request(probe).get('/ctx');
    expect((anonymous.body as { user: unknown }).user).toBeNull();
  });
});

describe('rejections', () => {
  it('rejects a wrong password with 401', async () => {
    const app = createApp();
    const email = uniqueEmail();
    await signUp(app, email);
    const res = await signIn(app, email, 'definitely the wrong one');
    expect(res.status).toBe(401);
  });

  it('rejects passwords shorter than 12 characters', async () => {
    const res = await signUp(createApp(), uniqueEmail(), { password: 'short-pass1' });
    expect(res.status).toBe(400);
  });

  it('rejects an unknown locale', async () => {
    const res = await signUp(createApp(), uniqueEmail(), { locale: 'fr' });
    expect(res.status).toBe(400);
  });

  it('rate-limits sign-in to 5 attempts per minute per IP (6th → 429)', async () => {
    const app = createApp();
    const email = uniqueEmail();
    await signUp(app, email);

    for (let i = 0; i < 5; i++) {
      const res = await signIn(app, email, 'wrong password attempt');
      expect(res.status).toBe(401);
    }
    const sixth = await signIn(app, email);
    expect(sixth.status).toBe(429);
    expect(sixth.body).toMatchObject({ ok: false, error: { code: 'E_RATE_LIMITED' } });
  });
});

describe('CSRF origin check (SDD §17)', () => {
  it.each([
    ['a foreign Origin', 'https://evil.example'],
    ['no Origin', undefined],
  ])('rejects a mutating request with %s → 403 E_FORBIDDEN', async (_label, origin) => {
    const req = request(createApp()).post('/api/auth/sign-up/email');
    if (origin) void req.set('Origin', origin);
    const res = await req.send({ name: 'X', email: uniqueEmail(), password: PASSWORD });
    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ ok: false, error: { code: 'E_FORBIDDEN' } });
  });

  it('lets safe methods through without an Origin', async () => {
    const res = await request(createApp()).get('/api/health');
    expect(res.status).toBe(200);
  });
});

describe('password reset (no paid email)', () => {
  it('creates an in-app notification for the user in each org they belong to', async () => {
    const app = createApp();
    const email = uniqueEmail();
    await signUp(app, email);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });

    const orgId = uuidv7();
    await prisma.organization.create({
      data: {
        id: orgId,
        slug: `org-${orgId}`,
        name: 'Org',
        kinds: ['COLLECTOR'],
        createdBy: user.id,
      },
    });
    await prisma.membership.create({
      data: { id: uuidv7(), orgId, userId: user.id, roles: ['COLLECTOR'] },
    });

    const res = await request(app)
      .post('/api/auth/request-password-reset')
      .set('Origin', ORIGIN)
      .send({ email, redirectTo: `${ORIGIN}/reset` });
    expect(res.status).toBe(200);

    const notes = await prisma.notification.findMany({ where: { userId: user.id } });
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ orgId, type: 'PASSWORD_RESET', entityType: 'USER' });
  });

  it('answers the same for an unknown email (no account enumeration)', async () => {
    const res = await request(createApp())
      .post('/api/auth/request-password-reset')
      .set('Origin', ORIGIN)
      .send({ email: uniqueEmail(), redirectTo: `${ORIGIN}/reset` });
    expect(res.status).toBe(200);
  });
});

describe('password reset logging (free tier, no email)', () => {
  it('never puts the reset URL in production logs', () => {
    const url = 'https://app.example/reset-password/tok?callbackURL=%2Freset';
    expect(resetLogFields('production', 'u1', url)).toEqual({ userId: 'u1' });
    expect(JSON.stringify(resetLogFields('production', 'u1', url))).not.toContain('tok');
    expect(resetLogFields('development', 'u1', url)).toEqual({ userId: 'u1', resetUrl: url });
  });
});
