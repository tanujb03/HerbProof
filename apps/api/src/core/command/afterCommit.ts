// Work to run only once a command's transaction has committed (e.g. cache invalidation): a
// rolled-back transaction never runs it, and nothing re-caches state that is about to change.
const pending = new WeakMap<object, (() => void)[]>();

export function afterCommit(tx: object, fn: () => void): void {
  const list = pending.get(tx) ?? [];
  list.push(fn);
  pending.set(tx, list);
}

/** Called by the runner: run (ok) or drop (rolled back) the callbacks of a finished transaction. */
export function settle(tx: object | null, committed: boolean): void {
  if (!tx) return;
  const list = pending.get(tx) ?? [];
  pending.delete(tx);
  if (!committed) return;
  for (const fn of list) fn();
}
