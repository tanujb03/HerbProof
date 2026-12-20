// The only way the web talks to the API (P54, CLAUDE.md "Data"). Queries: GET /api/q/:name with the
// input as query params (POST when it is nested or long). Commands: POST /api/cmd/:name with X-Org-Id
// and an Idempotency-Key. Failures become ApiError; a sleeping API emits `apiCold`.

import { apiEvents } from './events';
import { getOrgId } from './orgStore';

import type { CommandName, Commands, QueryName, Queries } from './registry';
import type { Receipt } from '@/lib/commandBus';
import type { ErrorCode } from '@herbproof/shared';

export class ApiError extends Error {
  readonly code: ErrorCode | 'E_NETWORK';
  readonly status: number | null;
  readonly field: string | undefined;
  readonly details: unknown;
  constructor(
    code: ErrorCode | 'E_NETWORK',
    message: string,
    status: number | null,
    field?: string,
    details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.field = field;
    this.details = details;
  }
}

const BASE = '/api';
const MAX_GET_URL = 1800;

type Primitive = string | number | boolean;
const isPrimitive = (v: unknown): v is Primitive =>
  ['string', 'number', 'boolean'].includes(typeof v);

/** Flat inputs (primitives, arrays of primitives) go in the query string; anything else is POSTed. */
export function toSearchParams(input: Record<string, unknown>): URLSearchParams | null {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(input)) {
    if (v === undefined || v === null) continue;
    if (isPrimitive(v)) params.append(k, String(v));
    else if (Array.isArray(v) && v.every(isPrimitive))
      for (const item of v) params.append(k, String(item));
    else return null;
  }
  return params;
}

let cold = false;
function markWarm() {
  if (cold) {
    cold = false;
    apiEvents.emit('apiWarm', undefined);
  }
}
function markCold(status: number | null) {
  cold = true;
  apiEvents.emit('apiCold', { status });
}

interface Envelope<T> {
  ok: boolean;
  data?: T;
  receipt?: Receipt;
  error?: { code: ErrorCode; message: string; field?: string; details?: unknown };
}

async function send<T>(url: string, init: RequestInit): Promise<Envelope<T>> {
  let res: Response;
  try {
    res = await fetch(url, { credentials: 'include', ...init });
  } catch (err) {
    markCold(null);
    throw new ApiError('E_NETWORK', err instanceof Error ? err.message : 'Network error', null);
  }
  let body: Envelope<T> | null;
  try {
    body = (await res.json()) as Envelope<T>;
  } catch {
    body = null;
  }
  if (!body || typeof body.ok !== 'boolean') {
    // No API envelope: our API always sends one, so a proxy or a sleeping free-tier instance answered
    // (Render wakes behind 502/503/504; a dev proxy that can't connect answers a bare 500).
    if (res.status >= 500) markCold(res.status);
    throw new ApiError(
      res.status >= 500 ? 'E_INTERNAL' : 'E_NETWORK',
      `HTTP ${String(res.status)}`,
      res.status,
    );
  }
  markWarm();
  if (!body.ok || !res.ok) {
    const e = body.error ?? { code: 'E_INTERNAL' as const, message: `HTTP ${String(res.status)}` };
    throw new ApiError(e.code, e.message, res.status, e.field, e.details);
  }
  return body;
}

function headers(extra?: Record<string, string>): Record<string, string> {
  const h: Record<string, string> = { Accept: 'application/json', ...extra };
  const org = getOrgId();
  if (org) h['X-Org-Id'] = org;
  return h;
}

export async function apiQuery<N extends QueryName>(
  name: N,
  input: Queries[N]['input'],
  opts: { signal?: AbortSignal } = {},
): Promise<Queries[N]['output']> {
  const params = toSearchParams(input);
  const getUrl = params ? `${BASE}/q/${name}${params.size ? `?${params.toString()}` : ''}` : null;
  const body =
    getUrl && getUrl.length <= MAX_GET_URL
      ? await send<Queries[N]['output']>(getUrl, {
          method: 'GET',
          headers: headers(),
          signal: opts.signal,
        })
      : await send<Queries[N]['output']>(`${BASE}/q/${name}`, {
          method: 'POST',
          headers: headers({ 'Content-Type': 'application/json' }),
          body: JSON.stringify(input),
          signal: opts.signal,
        });
  return body.data as Queries[N]['output'];
}

export interface CommandResult<T> {
  data: T;
  receipt: Receipt;
}

export async function apiCommand<N extends CommandName>(
  name: N,
  input: Commands[N]['input'],
  opts: { idempotencyKey: string; headers?: Record<string, string>; signal?: AbortSignal },
): Promise<CommandResult<Commands[N]['output']>> {
  const body = await send<Commands[N]['output']>(`${BASE}/cmd/${name}`, {
    method: 'POST',
    headers: headers({
      'Content-Type': 'application/json',
      'Idempotency-Key': opts.idempotencyKey,
      ...opts.headers,
    }),
    // bigint never reaches here: quantities travel as decimal strings / integer-gram strings.
    body: JSON.stringify(input),
    signal: opts.signal,
  });
  return {
    data: body.data as Commands[N]['output'],
    receipt: body.receipt ?? { command: name, auditIds: [], at: new Date().toISOString() },
  };
}
