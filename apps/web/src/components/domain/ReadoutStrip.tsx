'use client';

// Readout strip (screens 06, 09): one bordered card, readouts in a row with dividers between
// (2 columns on phones). An item with `onSelect` is a button (My Work: scroll to its section).
// Tiles fade up with a 30 ms stagger (FadeUp). Values may roll (MI-02) via Readout `animate`.
import { FadeUp } from '@/components/motion/FadeUp';
import { cn } from '@/lib/utils';

import { Readout, type ReadoutProps } from './Readout';

export interface StripItem extends Pick<ReadoutProps, 'label' | 'value' | 'unit' | 'animate'> {
  key: string;
  onSelect?: () => void;
}

export function ReadoutStrip({
  items,
  size = 'lg',
  label,
  className,
}: {
  items: readonly StripItem[];
  size?: ReadoutProps['size'];
  label?: string;
  className?: string;
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        'grid grid-cols-2 overflow-hidden rounded-md border border-border bg-bg-card',
        items.length >= 5 ? 'md:grid-cols-5' : 'md:grid-cols-4',
        className,
      )}
    >
      {items.map((item, i) => {
        const body = (
          <Readout
            size={size}
            label={item.label}
            value={item.value}
            unit={item.unit}
            animate={item.animate}
          />
        );
        return (
          <FadeUp
            key={item.key}
            index={i}
            className="border-divider [&:not(:first-child)]:border-l max-md:[&:nth-child(2n+1)]:border-l-0 max-md:[&:nth-child(n+3)]:border-t"
          >
            {item.onSelect ? (
              <button
                type="button"
                onClick={item.onSelect}
                className="h-full w-full px-[16px] py-[14px] text-left transition-colors duration-[var(--dur-1)] hover:bg-bg-subtle"
              >
                {body}
              </button>
            ) : (
              <div className="px-[16px] py-[14px]">{body}</div>
            )}
          </FadeUp>
        );
      })}
    </section>
  );
}
