// SPIKE (P14): CopilotKit v2 runtime mounted in Express at /api/copilotkit (SDD §15.2).
// Fetch-native handler bridged with Request/Readable.fromWeb; mounted before express.json().
import { Readable } from 'node:stream';

import { CopilotRuntime, createCopilotRuntimeHandler } from '@copilotkit/runtime/v2';
import { fromNodeHeaders } from 'better-auth/node';

import { auth } from '../../auth/betterAuth.js';
import { AppError } from '../../core/errors/AppError.js';

import { createBuiltInAgent } from './builtInAgent.js';
import { copilotContext } from './context.js';
import { LangGraphSpikeAgent } from './langgraphAgent.js';

import type { Request as ExpressRequest, RequestHandler } from 'express';

// No third-party telemetry from our server (privacy; SDD §17). Set before the runtime is built.
process.env.COPILOTKIT_TELEMETRY_DISABLED ??= 'true';

const runtime = new CopilotRuntime({
  agents: {
    default: createBuiltInAgent(), // Option B
    langgraph: new LangGraphSpikeAgent(), // Option A
  },
});

const handler = createCopilotRuntimeHandler({ runtime, basePath: '/api/copilotkit' });

function toFetchRequest(req: ExpressRequest): Request {
  const url = `${req.protocol}://${req.get('host') ?? 'localhost'}${req.originalUrl}`;
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (Array.isArray(v))
      v.forEach((x) => {
        headers.append(k, x);
      });
    else if (v !== undefined) headers.set(k, v);
  }
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  return new Request(url, {
    method: req.method,
    headers,
    ...(hasBody && { body: Readable.toWeb(req) as ReadableStream, duplex: 'half' }),
  });
}

/** Session-checked bridge; the raw body stream goes straight to the runtime. */
/** Chat payloads are small; capping them also bounds validation work inside the runtime. */
const MAX_BODY_BYTES = 256 * 1024;

export const copilotKitMount: RequestHandler = async (req, res, next) => {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const length = Number(req.get('content-length'));
      if (!Number.isFinite(length) || length > MAX_BODY_BYTES) {
        throw new AppError('E_VALIDATION', {
          message: 'Request body missing a length or too large.',
        });
      }
    }
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session) throw new AppError('E_UNAUTHENTICATED');
    const u = session.user;
    const locale = u.locale === 'hi' || u.locale === 'mr' ? u.locale : 'en';
    const ctx = {
      requestId: typeof req.id === 'string' ? req.id : JSON.stringify(req.id),
      user: { id: u.id, name: u.name, locale },
      orgId: null,
      roles: [],
      isSandbox: false,
      via: 'COPILOT',
    } as const;

    await copilotContext.run({ ...ctx, roles: [] }, async () => {
      const response = await handler(toFetchRequest(req));
      res.status(response.status);
      response.headers.forEach((value, key) => {
        res.setHeader(key, value);
      });
      // SSE must reach the client unbuffered, including through the Next/Vercel rewrite (ADR-0007):
      // `no-transform` stops compression middleware (next start gzips proxied responses) from
      // holding the stream back; X-Accel-Buffering does the same for nginx-style proxies.
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders();
      if (!response.body) {
        res.end();
        return;
      }
      await new Promise<void>((resolve, reject) => {
        Readable.fromWeb(response.body as never)
          .on('error', reject)
          .pipe(res)
          .on('finish', resolve)
          .on('error', reject);
      });
    });
  } catch (err) {
    next(err);
  }
};
