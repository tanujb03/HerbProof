'use client';

// Work-queue row (screen 06): 52 px; kind icon 18 · code (SpecimenChip for lots, mono otherwise) ·
// title text-sm 500 + subtitle text-xs muted · StatusBadge · age mono 11 · chevron. The whole row is
// one link; MI-09 hover (lime inset bar).
import {
  ChevronRight,
  ClipboardList,
  FileCheck2,
  FileText,
  FlaskConical,
  Gavel,
  Handshake,
  Package,
  Radar,
  Truck,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';

import { rowHoverClass } from '@/components/motion/RowHover';
import { Link } from '@/lib/i18n/navigation';
import { cn } from '@/lib/utils';

import { StatusBadge } from './StatusBadge';

import type { StatusKind } from './status';

export type QueueKind =
  | 'LOT'
  | 'TRANSFER'
  | 'SAMPLE'
  | 'TEST_ORDER'
  | 'RESULT_SET'
  | 'QA_REVIEW'
  | 'FLAG'
  | 'INVITE'
  | 'PARTNER'
  | 'SPEC_VERSION';

const KIND: Record<QueueKind, { Icon: LucideIcon; status: StatusKind }> = {
  LOT: { Icon: Package, status: 'lot' },
  TRANSFER: { Icon: Truck, status: 'transfer' },
  SAMPLE: { Icon: FlaskConical, status: 'order' },
  TEST_ORDER: { Icon: ClipboardList, status: 'order' },
  RESULT_SET: { Icon: FileCheck2, status: 'result' },
  QA_REVIEW: { Icon: Gavel, status: 'review' },
  FLAG: { Icon: Radar, status: 'alert' },
  INVITE: { Icon: UserPlus, status: 'invite' },
  PARTNER: { Icon: Handshake, status: 'invite' },
  SPEC_VERSION: { Icon: FileText, status: 'result' },
};

export interface QueueRowProps {
  kind: QueueKind;
  code: string | null;
  title: string;
  /** Botanical name, shown in italics after the common-name title (screen 06). */
  botanical?: string | null;
  subtitle?: string | null;
  status: string;
  age: string;
  ageTitle?: string;
  href: string;
  investigating?: boolean;
}

export function QueueRow({
  kind,
  code,
  title,
  botanical,
  subtitle,
  status,
  age,
  ageTitle,
  href,
  investigating = false,
}: QueueRowProps) {
  const { Icon, status: statusKind } = KIND[kind];
  return (
    <li className={cn(rowHoverClass, 'relative border-t border-divider first:border-t-0')}>
      <Link
        href={href}
        className="flex min-h-[52px] items-center gap-[12px] px-[16px] py-[8px] pointer-coarse:min-h-[56px]"
      >
        <Icon aria-hidden className="size-[18px] shrink-0 text-fg-muted" />
        {code && (
          <span className="inline-flex w-[148px] shrink-0 items-center gap-[6px] max-sm:hidden">
            {kind === 'LOT' || kind === 'FLAG' ? (
              <span
                aria-hidden
                className={cn(
                  'relative size-[12px] shrink-0 rounded-xs bg-[image:var(--resin-gradient)]',
                )}
              >
                {investigating && (
                  <span className="absolute -right-[3px] -top-[3px] size-[6px] rounded-pill bg-saffron" />
                )}
              </span>
            ) : null}
            <span className="truncate font-mono text-[12px] font-medium text-fg">{code}</span>
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-text-sm text-fg">
            <span className="font-medium">{title}</span>
            {botanical && botanical !== title && (
              <i className="ml-[6px] text-text-xs text-fg-muted">{botanical}</i>
            )}
          </span>
          {subtitle && (
            <span className="block truncate text-text-xs text-fg-muted">{subtitle}</span>
          )}
        </span>
        <StatusBadge kind={statusKind} value={status} className="max-sm:hidden" />
        <span
          title={ageTitle}
          className="min-w-[32px] shrink-0 whitespace-nowrap text-right font-mono text-[11px] text-fg-muted tnum"
        >
          {age}
        </span>
        <ChevronRight aria-hidden className="size-[16px] shrink-0 text-fg-muted" />
      </Link>
    </li>
  );
}
