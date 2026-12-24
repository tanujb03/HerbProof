// Igloo HUD frame (screen 21, DS §2.5): four 16 px corner brackets in --hud around the content and a
// mono label top-left. The frame is decoration (aria-hidden); the label is real text.
import { cn } from '@/lib/utils';

import type { ReactNode } from 'react';

const CORNERS = [
  'left-0 top-0 border-l-2 border-t-2',
  'right-0 top-0 border-r-2 border-t-2',
  'bottom-0 left-0 border-b-2 border-l-2',
  'bottom-0 right-0 border-b-2 border-r-2',
] as const;

export function HudFrame({
  label,
  children,
  className,
}: {
  label: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('relative px-[10px] pb-[10px] pt-[30px]', className)}>
      {CORNERS.map((c) => (
        <span
          key={c}
          aria-hidden
          data-testid="hud-corner"
          className={cn('pointer-events-none absolute z-[2] size-[16px] border-hud', c)}
        />
      ))}
      <p className="pointer-events-none absolute left-[26px] top-[6px] font-mono text-[11px] uppercase leading-[16px] tracking-[0.06em] text-fg-muted">
        {label}
      </p>
      {children}
    </div>
  );
}
