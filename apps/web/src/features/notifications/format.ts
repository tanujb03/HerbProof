// Notification display helpers (bell + screen 25): the record code a notification is about, its
// colour family (the row dot), and its link. Pure (tested).
import type { StatusFamily } from '@/components/domain/status';

export const codeOf = (p: Record<string, unknown>) =>
  [p.lotCode, p.code, p.testOrder, p.rootCode, p.review, p.sample].find(
    (v): v is string => typeof v === 'string',
  ) ?? '';

/** Dot colour by kind: alarms saffron/bad, lab and QA outcomes ok, movement warn, the rest neutral. */
export function familyOf(type: string): StatusFamily {
  if (type === 'LOT_RECALLED' || type === 'TEST_ORDER_REJECTED') return 'bad';
  if (type === 'INVESTIGATION_RAISED') return 'investigation';
  if (type.startsWith('TRANSFER_')) return type === 'TRANSFER_RECEIVED' ? 'ok' : 'warn';
  if (type === 'RESULT_SET_SIGNED' || type === 'QA_DECIDED' || type === 'TEST_ORDER_ACCEPTED')
    return 'ok';
  if (type.startsWith('RESULT_SET_') || type.startsWith('TEST_ORDER_')) return 'warn';
  return 'neutral';
}

export const DOT: Record<StatusFamily, string> = {
  ok: 'bg-ok-fg',
  bad: 'bg-bad-fg',
  investigation: 'bg-saffron',
  warn: 'bg-warn-fg',
  neutral: 'bg-fg-faint',
  reported: 'bg-reported-fg',
};

export const linkOf = (p: Record<string, unknown>) =>
  typeof p.link === 'string' && p.link.startsWith('/app') ? p.link : null;
