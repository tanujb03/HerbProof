// Deterministic JSON for hashing (idempotency R8, confirmation tokens R14) and JSON-safe audit data.
import { createHash } from 'node:crypto';

/** BigInt → string, Date → ISO, Decimal-like → string; drops undefined. */
export function toJsonSafe(value: unknown): unknown {
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(toJsonSafe);
  if (value !== null && typeof value === 'object') {
    // Prisma.Decimal and similar expose a precise toString/toJSON.
    if ('toJSON' in value && typeof value.toJSON === 'function') {
      return toJsonSafe((value as { toJSON: () => unknown }).toJSON());
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) out[k] = toJsonSafe(v);
    }
    return out;
  }
  return value;
}

/** JSON with object keys sorted at every level. */
export function canonicalJson(value: unknown): string {
  const sort = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(sort);
    if (v !== null && typeof v === 'object') {
      return Object.fromEntries(
        Object.keys(v)
          .sort()
          .map((k) => [k, sort((v as Record<string, unknown>)[k])]),
      );
    }
    return v;
  };
  return JSON.stringify(sort(toJsonSafe(value)));
}

export function sha256Hex(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}
