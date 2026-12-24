// The one clock for writes (chapter 09c). The runner pins every command to ONE instant, and every
// time the command writes agrees with it:
//   - app code: `now()` and `newId()` (uuidv7 carries its creation time; lab turnaround reads it);
//   - DB defaults: columns default to `app_now()`, which reads the transaction-local setting
//     `herbproof.now` that the runner sets in the command's transaction (migration seed_clock).
// The instant is the API server's clock (`new Date()` when the command starts), so app-side and DB
// times can't disagree when the DB host's clock drifts. Only the sandbox seed may pick a past
// instant (RunOptions.at, via SYSTEM in a sandbox org): real orgs always get the server time.
// Outside a command `now()` is `new Date()`, `newId()` a plain uuidv7 and `app_now()` = now().
import { AsyncLocalStorage } from 'node:async_hooks';

import { v7 } from 'uuid';

const pinned = new AsyncLocalStorage<number>();

/** The current write time: the command's pinned instant, else the server time. */
export function now(): Date {
  const at = pinned.getStore();
  return at === undefined ? new Date() : new Date(at);
}

/** Ids made in one pinned millisecond still sort in creation order (uuidv7's 32-bit seq field). */
let seq = Math.floor(Math.random() * 0x7fffffff);

/** A uuidv7 whose timestamp is `now()`. */
export function newId(): string {
  const at = pinned.getStore();
  if (at === undefined) return v7();
  seq = (seq + 1) % 0xffffffff;
  return v7({ msecs: at, seq });
}

/** The pinned instant, or undefined (the runner sets `herbproof.now` in its transaction from it). */
export function pinnedInstant(): Date | undefined {
  const at = pinned.getStore();
  return at === undefined ? undefined : new Date(at);
}

/**
 * Runner only: run `fn` with the clock pinned at `at` (the server time, or the seed's past instant,
 * which the runner accepts only from the sandbox seed). Nothing else may call this.
 */
export function runPinnedAt<T>(at: Date, fn: () => Promise<T>): Promise<T> {
  if (Number.isNaN(at.getTime())) throw new Error('runPinnedAt: invalid date');
  return pinned.run(at.getTime(), fn);
}
