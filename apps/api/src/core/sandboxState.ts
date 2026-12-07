// The shared sandbox's rebuild state (P48/D, 7 Dec): one rebuild at a time per process; callers who
// ask while one runs join it. While RESETTING, visitors' sandbox commands/queries and "Enter as"
// answer E_SANDBOX_RESETTING (503, retryAfterS), and the public endpoints report the state.
// (Render runs one instance; with several, this would move to a database row.)
import { AppError } from './errors/AppError.js';

export type SandboxState = 'READY' | 'RESETTING' | 'FAILED';

let state: SandboxState = 'READY';
let since = new Date();
let lastMs: number | null = null;
let lastTo: string | null = null;
let lastError: string | null = null;
let running: Promise<number> | null = null;

export function sandboxStatus() {
  return { state, since: since.toISOString(), lastMs, lastTo, error: lastError };
}

export const isSandboxResetting = (): boolean => running !== null;

/** Seconds a client should wait: the last rebuild's duration (or 30 s before the first). */
export const retryAfterS = (): number => Math.max(5, Math.ceil((lastMs ?? 30_000) / 1000));

export function assertSandboxOpen(): void {
  if (running)
    throw new AppError('E_SANDBOX_RESETTING', { details: { retryAfterS: retryAfterS() } });
}

/** Start `job` unless one is running (then join it). The promise settles when the rebuild ends. */
export function startSandboxJob(
  to: string,
  job: () => Promise<number>,
): { joined: boolean; done: Promise<number> } {
  if (running) return { joined: true, done: running };
  state = 'RESETTING';
  since = new Date();
  lastTo = to;
  lastError = null;
  const p = job().then(
    (ms) => {
      lastMs = ms;
      state = 'READY';
      since = new Date();
      return ms;
    },
    (err: unknown) => {
      state = 'FAILED';
      lastError = err instanceof Error ? err.message : String(err);
      since = new Date();
      throw err;
    },
  );
  running = p.finally(() => {
    running = null;
  });
  return { joined: false, done: running };
}

/** Resolves when no rebuild is running (whatever its outcome). */
export function waitForSandbox(): Promise<void> {
  return running
    ? running.then(
        () => undefined,
        () => undefined,
      )
    : Promise.resolve();
}
