// Status families (DS §2.3): every status value maps to one colour family + one lucide icon.
// The family decides colour; the label always comes from messages (`status.<kind>.<VALUE>`).
import {
  CircleCheck,
  CircleDashed,
  CircleQuestionMark,
  FileText,
  Hourglass,
  Lock,
  OctagonX,
  Radar,
  Truck,
  type LucideIcon,
} from 'lucide-react';

export type StatusFamily = 'ok' | 'bad' | 'investigation' | 'warn' | 'neutral' | 'reported';

export const familyClasses: Record<StatusFamily, string> = {
  ok: 'text-ok-fg bg-ok-bg border-ok-border',
  bad: 'text-bad-fg bg-bad-bg border-bad-border',
  investigation: 'text-bad-fg bg-inv-bg border-saffron border-dashed',
  warn: 'text-warn-fg bg-warn-bg border-warn-border',
  neutral: 'text-neutral-fg bg-neutral-bg border-neutral-border',
  reported: 'text-reported-fg bg-reported-bg border-reported-border',
};

export const familyIcon: Record<StatusFamily, LucideIcon> = {
  ok: CircleCheck,
  bad: OctagonX,
  investigation: Radar,
  warn: Hourglass,
  neutral: CircleDashed,
  reported: FileText,
};

export type StatusKind =
  'lot' | 'transfer' | 'order' | 'result' | 'review' | 'verdict' | 'alert' | 'invite' | 'sample';

type Entry = readonly [StatusFamily, LucideIcon?];

// Values not listed fall back to neutral (a new enum value must still render legibly).
const MAP: Record<StatusKind, Record<string, Entry>> = {
  invite: { PENDING: ['warn'], ACCEPTED: ['neutral'], EXPIRED: ['neutral'] },
  lot: {
    DRAFT: ['neutral'],
    ACTIVE: ['ok'],
    IN_TRANSIT: ['warn', Truck],
    DEPLETED: ['neutral'],
    QUARANTINED: ['warn', Lock],
    REJECTED: ['bad'],
  },
  transfer: {
    DISPATCHED: ['warn', Truck],
    RECEIVED: ['ok'],
    RECEIVED_WITH_DISCREPANCY: ['warn', CircleQuestionMark],
    CANCELLED: ['neutral'],
  },
  order: {
    REQUESTED: ['warn'],
    ACCEPTED: ['warn'],
    REJECTED: ['bad'],
    IN_PROGRESS: ['warn'],
    SUBMITTED: ['warn'],
    SIGNED: ['ok'],
    CANCELLED: ['neutral'],
  },
  result: {
    DRAFT: ['neutral'],
    SUBMITTED: ['warn'],
    RETURNED: ['warn', CircleQuestionMark],
    SIGNED: ['ok'],
    SUPERSEDED: ['neutral'],
  },
  review: { AWAITING: ['warn'], OPEN: ['warn'], DECIDED: ['ok'], CANCELLED: ['neutral'] },
  verdict: {
    CONFORMING: ['ok'],
    NON_CONFORMING: ['bad'],
    MISSING: ['warn', CircleQuestionMark],
    NOT_TESTED: ['neutral'],
    INCONCLUSIVE: ['warn', CircleQuestionMark],
    REPORTED: ['reported'],
    PASS: ['ok'],
    FAIL: ['bad'],
    INCOMPLETE: ['warn'],
  },
  alert: { UNDER_INVESTIGATION: ['investigation'], RECALLED: ['bad'] },
  sample: {
    NOT_SENT: ['neutral'],
    AT_LAB: ['warn'],
    RETURNED: ['warn', CircleQuestionMark],
    SIGNED: ['ok'],
    CLOSED: ['neutral'],
  },
};

export function statusStyle(
  kind: StatusKind,
  value: string,
): { family: StatusFamily; Icon: LucideIcon } {
  const [family, icon] = MAP[kind][value] ?? (['neutral'] as const);
  return { family, Icon: icon ?? familyIcon[family] };
}
