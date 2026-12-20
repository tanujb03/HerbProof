import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError, apiCommand, apiQuery, toSearchParams } from './client';
import { apiEvents } from './events';
import { setOrgId } from './orgStore';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('toSearchParams', () => {
  it('flat inputs → params (arrays repeat), nested → null (POST)', () => {
    expect(
      toSearchParams({ status: ['ACTIVE', 'DRAFT'], limit: 25, q: undefined })?.toString(),
    ).toBe('status=ACTIVE&status=DRAFT&limit=25');
    expect(toSearchParams({ draft: [{ code: 'PB' }] })).toBeNull();
  });
});

describe('api client', () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    setOrgId('org-1');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
    setOrgId(null);
  });

  it('queries GET /api/q/:name with params and X-Org-Id', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { ok: true, data: { items: [], nextCursor: null } }));
    const out = await apiQuery('lot.list', { limit: 25 });
    expect(out).toEqual({ items: [], nextCursor: null });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('/api/q/lot.list?limit=25');
    expect((init?.headers as Record<string, string>)['X-Org-Id']).toBe('org-1');
  });

  it('nested query input is POSTed', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { ok: true, data: {} }));
    await apiQuery('resultSet.evaluate', {
      testOrderId: 'x',
      draft: [{ code: 'PB', value: '1' }],
    } as never);
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('POST');
  });

  it('commands POST with the Idempotency-Key and return data + receipt', async () => {
    const receipt = { command: 'lot.submit', auditIds: ['a'], at: '2026-12-14T05:12:00Z' };
    fetchMock.mockResolvedValueOnce(json(200, { ok: true, data: { id: 'l1' }, receipt }));
    const res = await apiCommand('lot.submit', { lotId: 'l1' } as never, { idempotencyKey: 'k-1' });
    expect(res.receipt).toEqual(receipt);
    const init = fetchMock.mock.calls[0]?.[1];
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/cmd/lot.submit');
    expect((init?.headers as Record<string, string>)['Idempotency-Key']).toBe('k-1');
  });

  it('{ ok:false, error } → ApiError with code and field', async () => {
    fetchMock.mockResolvedValueOnce(
      json(422, {
        ok: false,
        error: {
          code: 'E_MASS_BALANCE',
          message: 'Inputs must equal outputs plus losses exactly.',
          field: 'outputs',
        },
      }),
    );
    const err = await apiCommand('operation.merge', {} as never, { idempotencyKey: 'k' }).catch(
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ code: 'E_MASS_BALANCE', field: 'outputs', status: 422 });
  });

  it('a sleeping API (503 without an envelope, or a network error) emits apiCold, then apiWarm', async () => {
    const events: string[] = [];
    const off1 = apiEvents.on('apiCold', () => events.push('cold'));
    const off2 = apiEvents.on('apiWarm', () => events.push('warm'));
    fetchMock.mockResolvedValueOnce(new Response('Service Unavailable', { status: 503 }));
    await expect(apiQuery('me', {})).rejects.toBeInstanceOf(ApiError);
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(apiQuery('me', {})).rejects.toMatchObject({ code: 'E_NETWORK' });
    fetchMock.mockResolvedValueOnce(json(200, { ok: true, data: {} }));
    await apiQuery('me', {});
    fetchMock.mockResolvedValueOnce(
      new Response('<html>Internal Server Error</html>', { status: 500 }),
    );
    await expect(apiQuery('me', {})).rejects.toBeInstanceOf(ApiError);
    expect(events).toEqual(['cold', 'cold', 'warm', 'cold']);
    off1();
    off2();
  });

  it('a 503 with our envelope (sandbox resetting) is an ApiError, not a cold start', async () => {
    const cold = vi.fn();
    const off = apiEvents.on('apiCold', cold);
    fetchMock.mockResolvedValueOnce(
      json(503, { ok: false, error: { code: 'E_SANDBOX_RESETTING', message: 'Resetting' } }),
    );
    await expect(apiQuery('me', {})).rejects.toMatchObject({ code: 'E_SANDBOX_RESETTING' });
    expect(cold).not.toHaveBeenCalled();
    off();
  });
});
