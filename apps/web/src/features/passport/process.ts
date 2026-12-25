// Screen 29 Process card: consecutive identical steps collapse into one line, e.g. three RECEIVED
// rows by the same organisation → "Received (3 lots) · by Aggregator & Processing Co." Pure.
import type { PassportDTO } from '@herbproof/shared';

export type ProcessRow = PassportDTO['process'][number];
/** A row plus how many identical rows it stands for (1 = shown as is). */
export type ProcessLine = ProcessRow & { repeat: number };

const same = (a: ProcessRow, b: ProcessRow) =>
  a.kind === b.kind && a.orgName === b.orgName && a.steps.join() === b.steps.join();

export function collapseProcess(rows: readonly ProcessRow[]): ProcessLine[] {
  const out: ProcessLine[] = [];
  for (const r of rows) {
    const last = out.at(-1);
    if (last && same(last, r)) {
      // COLLECTED rows already carry a lot count: add them up instead of counting rows.
      if (r.kind === 'COLLECTED') last.count += r.count;
      else last.repeat += 1;
    } else out.push({ ...r, repeat: 1 });
  }
  return out;
}
