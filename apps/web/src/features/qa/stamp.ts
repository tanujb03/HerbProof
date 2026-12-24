// MI-33 for QA (screen 20): which stamp a decided review carries.
import type { Verdict } from '@/components/motion/VerdictStamp';
import type { DossierDTO } from '@herbproof/shared';

/** The stamp for a decided review (MI-33). */
export function stampFor(d: Pick<DossierDTO, 'kind' | 'lot' | 'review'>): Verdict | null {
  if (d.review.status !== 'DECIDED') return null;
  if (d.kind === 'QUARANTINE') return d.lot.status === 'REJECTED' ? 'REJECTED' : 'RELEASED';
  const kinds = new Set(d.review.allocations.map((a) => a.kind));
  if (kinds.size === 1 && kinds.has('ACCEPT')) return 'RELEASED';
  if (kinds.size === 1 && kinds.has('REJECT')) return 'REJECTED';
  return 'DECIDED';
}
