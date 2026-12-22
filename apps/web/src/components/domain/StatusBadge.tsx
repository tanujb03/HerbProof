'use client';

// StatusBadge (DS §9.5): height 22, padding 0 8, radius 4, text-xs 500, icon 14; colour + icon + text.
// MI-11: a live status change glitches for 160 ms and the new label scrambles in; never on load.
import { useTranslations } from 'next-intl';

import { GlitchSlices, useGlitch } from '@/components/motion/GlitchSwap';
import { Scramble } from '@/components/motion/Scramble';
import { cn } from '@/lib/utils';

import { familyClasses, statusStyle, type StatusKind } from './status';

export interface StatusBadgeProps {
  kind: StatusKind;
  value: string;
  className?: string;
}

export function StatusBadge({ kind, value, className }: StatusBadgeProps) {
  const t = useTranslations('status');
  const { family, Icon } = statusStyle(kind, value);
  // Keys are dynamic (new enum values may arrive before their label); fall back to the literal.
  const key = `${kind}.${value}` as Parameters<typeof t>[0];
  const label = t.has(key) ? t(key) : value;
  const glitch = useGlitch(value);
  const content = (
    <>
      <Icon aria-hidden className="size-[14px]" />
      <Scramble text={label} trigger="change" />
    </>
  );
  return (
    <span
      data-family={family}
      className={cn(
        'relative inline-flex h-[22px] shrink-0 items-center gap-[4px] whitespace-nowrap rounded-sm border px-[8px] text-text-xs font-medium',
        familyClasses[family],
        className,
      )}
    >
      {content}
      <GlitchSlices play={glitch}>{content}</GlitchSlices>
    </span>
  );
}
