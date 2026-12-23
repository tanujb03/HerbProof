// Evidence uploads to Postgres blobs (SDD §7 Files, §9.2, §17 Files).
import { createHash } from 'node:crypto';

import request from 'supertest';
import { v7 as uuidv7 } from 'uuid';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { EVIDENCE_MAX_BYTES, SANDBOX_EVIDENCE_LIMIT } from '@herbproof/shared';

import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { cleanFileName, sniffMime } from '../src/modules/evidence/service.js';

import { ORIGIN, signUpAndIn, type ApiOk, type TestUser } from './helpers/http.js';

import type { Express } from 'express';

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const png = (size = 1024) => {
  const b = Buffer.alloc(size, 0x11);
  Buffer.from(PNG_SIG).copy(b);
  return b;
};

type Evidence = {
  id: string;
  sha256: string;
  mime: string;
  sizeBytes: number;
  supersedesId: string | null;
};

let app: Express;
let owner: { user: TestUser; orgId: string; lotId: string };
let outsider: { user: TestUser; orgId: string };

async function orgWithUser(kind: string, name: string) {
  const user = await signUpAndIn(app, name);
  const res = await request(app)
    .post('/api/cmd/org.create')
    .set('Origin', ORIGIN)
    .set('Cookie', user.cookie)
    .set('Idempotency-Key', uuidv7())
    .send({ name, kinds: [kind] });
  return { user, orgId: (res.body as ApiOk<{ org: { id: string } }>).data.org.id };
}

function upload(
  as: { user: TestUser; orgId: string },
  file: Buffer,
  fields: Record<string, string>,
  name = 'coa.png',
  key = uuidv7(),
) {
  const req = request(app)
    .post('/api/evidence')
    .set('Origin', ORIGIN)
    .set('Cookie', as.user.cookie)
    .set('X-Org-Id', as.orgId)
    .set('Idempotency-Key', key);
  for (const [k, v] of Object.entries(fields)) void req.field(k, v);
  return req.attach('file', file, name);
}

beforeEach(() => {
  app = createApp();
});

beforeAll(async () => {
  app = createApp();
  const o = await orgWithUser('COLLECTOR', 'Owner Org');
  const material = await prisma.material.create({
    data: {
      id: uuidv7(),
      botanicalName: `Evidentia plantae${uuidv7().slice(-5)}`,
      plantPart: 'ROOT',
    },
  });
  const lot = await prisma.lot.create({
    data: {
      id: uuidv7(),
      code: `LOT-EV-${uuidv7().slice(-6)}`,
      holderOrgId: o.orgId,
      originOrgId: o.orgId,
      materialId: material.id,
      form: 'FRESH',
      qtyG: 1000n,
      initialQtyG: 1000n,
      status: 'ACTIVE',
      originType: 'SOURCE',
      declaredBy: o.user.userId,
    },
  });
  owner = { ...o, lotId: lot.id };
  outsider = await orgWithUser('COLLECTOR', 'Outsider Org');
});

describe('sniffing', () => {
  it('recognises PDF, PNG, JPEG and WebP by their bytes only', () => {
    expect(sniffMime(Buffer.from('%PDF-1.7\n'))).toBe('application/pdf');
    expect(sniffMime(png(16))).toBe('image/png');
    expect(sniffMime(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toBe('image/jpeg');
    expect(
      sniffMime(
        Buffer.concat([Buffer.from('RIFF'), Buffer.from([1, 2, 3, 4]), Buffer.from('WEBPVP8 ')]),
      ),
    ).toBe('image/webp');
    expect(sniffMime(Buffer.from('GIF89a'))).toBeNull();
    expect(sniffMime(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg">'))).toBeNull();
  });

  it('cleans file names: no paths, quotes or control characters', () => {
    expect(cleanFileName('C:\\Users\\x\\CoA "lot".pdf')).toBe('CoA lot.pdf');
    expect(cleanFileName('../../etc/passwd')).toBe('passwd');
    expect(cleanFileName('a\u0000b\u001fc\u007f.png')).toBe('abc.png');
    expect(cleanFileName('   ')).toBe('file');
    expect(cleanFileName('अश्वगंधा-CoA.pdf')).toBe('अश्वगंधा-CoA.pdf');
  });
});

describe('POST /api/evidence', () => {
  it('stores the file as a blob with its sha256 and sniffed type, in one transaction with the row', async () => {
    const file = png(2048);
    const res = await upload(owner, file, { linkedType: 'LOT', linkedId: owner.lotId });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const ev = (res.body as ApiOk<Evidence>).data;
    expect(ev).toMatchObject({
      mime: 'image/png',
      sizeBytes: 2048,
      sha256: createHash('sha256').update(file).digest('hex'),
    });
    const row = await prisma.evidence.findUniqueOrThrow({ where: { id: ev.id } });
    const blob = await prisma.evidenceBlob.findUniqueOrThrow({
      where: { storageKey: row.storageKey },
    });
    expect(Buffer.from(blob.bytes).equals(file)).toBe(true);
    // The audit row records the digest, never the bytes.
    const audit = await prisma.auditEvent.findFirstOrThrow({
      where: { command: 'evidence.upload', entityId: ev.id },
    });
    expect(JSON.stringify(audit.after).length).toBeLessThan(1000);
  });

  it('rejects wrong magic bytes (a text file named .png) with E_VALIDATION', async () => {
    const before = await prisma.evidence.count();
    const res = await upload(
      owner,
      Buffer.from('just some text pretending to be an image'),
      { linkedType: 'LOT', linkedId: owner.lotId },
      'fake.png',
    );
    expect(res.status).toBe(400);
    expect((res.body as { error: { code: string } }).error.code).toBe('E_VALIDATION');
    expect(await prisma.evidence.count()).toBe(before);
  });

  it('accepts exactly 5 MB and rejects 5 MB + 1 byte', async () => {
    const atLimit = await upload(owner, png(EVIDENCE_MAX_BYTES), {
      linkedType: 'LOT',
      linkedId: owner.lotId,
    });
    expect(atLimit.status, JSON.stringify(atLimit.body)).toBe(200);

    const before = await prisma.evidence.count();
    const over = await upload(owner, png(EVIDENCE_MAX_BYTES + 1), {
      linkedType: 'LOT',
      linkedId: owner.lotId,
    });
    expect(over.status).toBe(400);
    expect((over.body as { error: { message: string } }).error.message).toMatch(/5 MB/);
    expect(await prisma.evidence.count()).toBe(before);
  });

  it("can't attach to another org's lot", async () => {
    const res = await upload(outsider, png(), { linkedType: 'LOT', linkedId: owner.lotId });
    expect(res.status).toBe(404);
  });

  it('replays the same response for the same Idempotency-Key', async () => {
    const key = uuidv7();
    const file = png(512);
    const a = await upload(
      owner,
      file,
      { linkedType: 'LOT', linkedId: owner.lotId },
      'same.png',
      key,
    );
    const b = await upload(
      owner,
      file,
      { linkedType: 'LOT', linkedId: owner.lotId },
      'same.png',
      key,
    );
    expect(b.body).toEqual(a.body);
    expect(
      await prisma.evidence.count({ where: { id: (a.body as ApiOk<Evidence>).data.id } }),
    ).toBe(1);
  });
});

describe('download', () => {
  it('serves the owner the exact bytes as an attachment with nosniff', async () => {
    const file = Buffer.from('%PDF-1.7\n% test certificate of analysis\n');
    const ev = (
      await upload(owner, file, { linkedType: 'LOT', linkedId: owner.lotId }, 'CoA lot 12.pdf')
    ).body as ApiOk<Evidence>;
    const res = await request(app)
      .get(`/api/evidence/${ev.data.id}/download`)
      .set('Cookie', owner.user.cookie)
      .set('X-Org-Id', owner.orgId)
      .buffer(true)
      .parse((r, cb) => {
        const chunks: Buffer[] = [];
        r.on('data', (c: Buffer) => chunks.push(c));
        r.on('end', () => {
          cb(null, Buffer.concat(chunks));
        });
      });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toMatch(/^attachment; filename="CoA lot 12.pdf"/);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect((res.body as Buffer).equals(file)).toBe(true);
  });

  it('refuses a foreign org with 403', async () => {
    const ev = (await upload(owner, png(), { linkedType: 'LOT', linkedId: owner.lotId }))
      .body as ApiOk<Evidence>;
    const res = await request(app)
      .get(`/api/evidence/${ev.data.id}/download`)
      .set('Cookie', outsider.user.cookie)
      .set('X-Org-Id', outsider.orgId);
    expect(res.status).toBe(403);
    expect((res.body as { error: { code: string } }).error.code).toBe('E_FORBIDDEN');
  });
});

describe('supersede and sandbox cap', () => {
  it('supersede links a new file and keeps the old one; a replaced file cannot be replaced twice', async () => {
    const old = (
      (await upload(owner, png(100), { linkedType: 'LOT', linkedId: owner.lotId }))
        .body as ApiOk<Evidence>
    ).data;
    const next = await upload(owner, png(200), { supersedesId: old.id }, 'coa-v2.png');
    expect(next.status, JSON.stringify(next.body)).toBe(200);
    expect((next.body as ApiOk<Evidence>).data.supersedesId).toBe(old.id);
    expect(await prisma.evidence.count({ where: { id: old.id } })).toBe(1);
    const again = await upload(owner, png(300), { supersedesId: old.id });
    expect(again.status).toBe(409);
  });

  it('evidence.list returns the own org’s files on a record, flags replaced ones, and nothing to others', async () => {
    const list = async (who: { user: TestUser; orgId: string }) =>
      request(app)
        .get('/api/q/evidence.list')
        .query({ linkedType: 'LOT', linkedId: owner.lotId })
        .set('Cookie', who.user.cookie)
        .set('X-Org-Id', who.orgId);
    const mine = await list(owner);
    expect(mine.status, JSON.stringify(mine.body)).toBe(200);
    const items = (
      mine.body as ApiOk<{ items: { id: string; superseded: boolean; uploaderName: string }[] }>
    ).data.items;
    expect(items.length).toBeGreaterThanOrEqual(2);
    expect(items.some((i) => i.superseded)).toBe(true);
    expect(items[0]?.uploaderName).toBeTruthy();
    const theirs = await list(outsider);
    expect((theirs.body as ApiOk<{ items: unknown[] }>).data.items).toEqual([]);
  });

  it(`a sandbox org stops at ${String(SANDBOX_EVIDENCE_LIMIT)} files with the reset hint`, async () => {
    const sb = await orgWithUser('COLLECTOR', 'Sandbox Org');
    await prisma.organization.update({ where: { id: sb.orgId }, data: { isSandbox: true } });
    const site = await prisma.site.create({
      data: {
        id: uuidv7(),
        orgId: sb.orgId,
        name: 'S',
        type: 'WILD',
        district: 'Nashik',
        state: 'Maharashtra',
      },
    });
    await prisma.evidence.createMany({
      data: Array.from({ length: SANDBOX_EVIDENCE_LIMIT }, (_, i) => ({
        id: uuidv7(),
        orgId: sb.orgId,
        linkedType: 'SITE' as const,
        linkedId: site.id,
        storageKey: `seed/${String(i)}-${uuidv7()}`,
        fileName: 'x.png',
        mime: 'image/png',
        sizeBytes: 1,
        sha256: 'x',
        uploadedBy: sb.user.userId,
      })),
    });
    const res = await upload(sb, png(), { linkedType: 'SITE', linkedId: site.id });
    expect(res.status).toBe(429);
    expect((res.body as { error: { code: string; message: string } }).error).toEqual({
      code: 'E_RATE_LIMITED',
      message: 'Sandbox evidence limit reached. Reset the sandbox to clear it.',
    });
  });
});
