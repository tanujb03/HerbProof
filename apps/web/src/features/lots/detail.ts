// Lot detail helpers (screen 09): audit history → Timeline events, the decided-lot disposition
// summary, and the lot ledger → MassBalanceBar lines. Pure, so they are unit-tested.
import type { BalanceLine } from '@/components/domain/MassBalanceBar';
import type { TimelineEvent, TimelineKind } from '@/components/domain/Timeline';
import type { LotRecords } from '@herbproof/shared';

export function eventKind(command: string): TimelineKind {
  if (command === 'qa.decide' || command.startsWith('qa.')) return 'decided';
  if (command.startsWith('transfer.')) return 'transfer';
  if (command.startsWith('investigation.') || command === 'lot.recall') return 'investigation';
  if (command.endsWith('Draft')) return 'draft';
  return 'operation';
}

export interface HistoryItem {
  id: string;
  command: string;
  at: string;
  via: string;
  org: { name: string } | null;
  own: boolean;
  before?: unknown;
  after?: unknown;
}

export function toTimeline(
  items: readonly HistoryItem[],
  title: (command: string) => string,
): TimelineEvent[] {
  return items.map((e) => ({
    id: e.id,
    kind: eventKind(e.command),
    title: title(e.command),
    org: e.org?.name ?? null,
    at: e.at,
    via: e.via,
    ...(e.own && { before: e.before, after: e.after }),
  }));
}

export type DispositionPart = { kind: 'ACCEPT' | 'QUARANTINE' | 'REJECT'; g: bigint };

/** The latest DECIDED review's allocations, largest first ("Rejected 150 kg · quarantined 29.5 kg"). */
export function dispositionSummary(reviews: LotRecords['qaReviews']): DispositionPart[] {
  const decided = reviews.find((r) => r.status === 'DECIDED');
  if (!decided) return [];
  const sums = new Map<DispositionPart['kind'], bigint>();
  for (const a of decided.allocations) {
    if (a.kind !== 'ACCEPT' && a.kind !== 'QUARANTINE' && a.kind !== 'REJECT') continue;
    sums.set(a.kind, (sums.get(a.kind) ?? 0n) + BigInt(a.g));
  }
  return [...sums]
    .map(([kind, g]) => ({ kind, g }))
    .filter((p) => p.g > 0n)
    .sort((a, b) => (b.g > a.g ? 1 : b.g < a.g ? -1 : 0));
}

/** Ledger → bar lines: children/dispositions and samples, then what is still on hand. */
export function ledgerLines(ledger: NonNullable<LotRecords['ledger']>): BalanceLine[] {
  const lines: BalanceLine[] = ledger.lines.map((l) => ({
    g: BigInt(l.g),
    kind: l.kind,
    category: l.category,
  }));
  const onHand = BigInt(ledger.onHandG);
  if (onHand > 0n) lines.push({ g: onHand, kind: 'output', category: 'ON_HAND' });
  return lines;
}
