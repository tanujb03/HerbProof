'use client';

// EvidenceBadge (DS §2.4, §9.6): height 20, text-2xs mono uppercase, icon 12. Fixed four kinds.
import { BadgeCheck, FlaskConical, Gavel, PencilLine, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';

export type EvidenceKind = 'DECLARED' | 'LAB_SIGNED' | 'QA_DECIDED' | 'SYNTHETIC';

const STYLE: Record<EvidenceKind, { className: string; Icon: LucideIcon }> = {
  DECLARED: { className: 'border-stone text-fg-muted bg-transparent', Icon: PencilLine },
  LAB_SIGNED: { className: 'border-ok-border bg-ok-bg text-ok-fg', Icon: BadgeCheck },
  // "Ink fill / cream text": fg/bg-canvas, so the badge stays a solid inverse in the dark theme.
  QA_DECIDED: { className: 'border-fg bg-fg text-bg-canvas', Icon: Gavel },
  SYNTHETIC: { className: 'synthetic-stripes border-border text-fg-muted', Icon: FlaskConical },
};

export function EvidenceBadge({ kind, className }: { kind: EvidenceKind; className?: string }) {
  const t = useTranslations('evidence');
  const { className: style, Icon } = STYLE[kind];
  return (
    <span
      data-evidence={kind}
      className={cn(
        'inline-flex h-[20px] font-mono text-text-2xs uppercase tracking-[0.08em] shrink-0 items-center gap-[4px] whitespace-nowrap rounded-xs border px-[6px] leading-none',
        style,
        className,
      )}
    >
      <Icon aria-hidden className="size-[12px]" />
      {t(kind)}
    </span>
  );
}
