// The recall path on the Trace graph (screen 21, P70): the edges that join the focus to the lots a
// recall would reach, in drawing order — first up from the focus through its ancestors, then down
// from those to the sister lots and to what the focus became. Each edge once; edges outside the
// impacted set are left alone. Pure (tested).
import { edgeId, type TraceEdge } from '@/components/domain/lineageLayout';

export function recallPath(
  focusLotId: string,
  edges: readonly TraceEdge[],
  impacted: ReadonlySet<string>,
): string[] {
  const inSet = (id: string) => id === focusLotId || impacted.has(id);
  const usable = edges.filter((e) => inSet(e.parentLotId) && inSet(e.childLotId));
  const order: string[] = [];
  const taken = new Set<string>();
  const take = (e: TraceEdge) => {
    const id = edgeId(e);
    if (taken.has(id)) return;
    taken.add(id);
    order.push(id);
  };

  // 1 · Upstream, breadth-first from the focus.
  const visited = [focusLotId];
  const seen = new Set(visited);
  for (let i = 0; i < visited.length; i++) {
    const lot = visited[i];
    for (const e of usable.filter((x) => x.childLotId === lot)) {
      take(e);
      if (!seen.has(e.parentLotId)) {
        seen.add(e.parentLotId);
        visited.push(e.parentLotId);
      }
    }
  }
  // 2 · Downstream from everything reached so far, nearest first.
  const queue = [...visited];
  for (let i = 0; i < queue.length; i++) {
    const lot = queue[i];
    for (const e of usable.filter((x) => x.parentLotId === lot)) {
      take(e);
      if (!seen.has(e.childLotId)) {
        seen.add(e.childLotId);
        queue.push(e.childLotId);
      }
    }
  }
  return order;
}

/** The impact table as CSV (Export impact CSV): one row per lot, RFC 4180 quoting. */
export function impactCsv(
  header: readonly string[],
  rows: readonly (readonly (string | null)[])[],
): string {
  const cell = (v: string | null) => {
    // Neutralise spreadsheet formulas: other organisations' names end up in these cells.
    const raw = v ?? '';
    const s = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
