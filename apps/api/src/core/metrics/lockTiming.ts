// How long lot row locks are held (lock acquired → transaction ends). Locks serialize competing
// operations on the same lots, so this is the latency other writers can be made to wait.
const lockedAt = new WeakMap<object, number>();
const MAX_SAMPLES = 5000;
const samples: { ms: number; command: string; ok: boolean }[] = [];

/** Called right after FOR UPDATE returns. Only the first lock in a transaction counts. */
export function markLocksAcquired(tx: object): void {
  if (!lockedAt.has(tx)) lockedAt.set(tx, performance.now());
}

/** Called by the runner when the transaction has committed or rolled back. Returns ms or null. */
export function recordLockRelease(tx: object, command: string, ok: boolean): number | null {
  const t0 = lockedAt.get(tx);
  if (t0 === undefined) return null;
  lockedAt.delete(tx);
  const ms = performance.now() - t0;
  samples.push({ ms, command, ok });
  if (samples.length > MAX_SAMPLES) samples.shift();
  return ms;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)] ?? 0;
}

export function lockStats(command?: string) {
  const ms = samples
    .filter((s) => command === undefined || s.command === command)
    .map((s) => s.ms)
    .sort((a, b) => a - b);
  const round = (n: number) => Math.round(n * 10) / 10;
  return {
    count: ms.length,
    p50: round(percentile(ms, 50)),
    p95: round(percentile(ms, 95)),
    max: round(ms.at(-1) ?? 0),
  };
}

export function resetLockStats(): void {
  samples.length = 0;
}
