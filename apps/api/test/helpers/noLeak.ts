// expectNoLeak (P32): a response (success body or error) must not contain another org's ids or codes.
import { expect } from 'vitest';

const json = (v: unknown) =>
  (JSON.stringify(v, (_k, x: unknown) => (typeof x === 'bigint' ? x.toString() : x)) as
    string | undefined) ?? '';

/**
 * Fails if any of `foreignIds` (UUIDs, human codes, names) appears anywhere in `response`.
 * Values the caller sent in `echo` are ignored: repeating the caller's own input is not a leak.
 */
export function expectNoLeak(
  response: unknown,
  foreignIds: readonly string[],
  echo?: unknown,
): void {
  const body = json(response).toLowerCase();
  const sent = json(echo).toLowerCase();
  const leaked = foreignIds.filter((id) => {
    const needle = id.toLowerCase();
    return !sent.includes(needle) && body.includes(needle);
  });
  expect(leaked, `foreign values in response: ${json(response).slice(0, 400)}`).toEqual([]);
}

/** A thrown AppError, shaped like the HTTP error body, so it can be scanned too. */
export function errorBody(e: unknown): unknown {
  if (e && typeof e === 'object' && 'code' in e) {
    const { code, message, details } = e as { code: string; message: string; details?: unknown };
    return { error: { code, message, details } };
  }
  return { error: String(e) };
}
