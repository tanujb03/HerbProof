'use client';

// SpecimenChip (DS §9.4): the lot-code chip. Resin swatch + mono code; investigation = pulsing
// saffron dot; recalled = solid saffron swatch + RECALLED micro-badge. Codes are never struck through.
// MI-10 (interactive chips): on hover the swatch tilts 8° and its highlight slides 3 px (180 ms), the
// border darkens; reduced motion → border only. MI-22: the investigation dot pulses with its own phase.
import { useTranslations } from 'next-intl';

import { Pulse } from '@/components/motion/Pulse';
import { Link } from '@/lib/i18n/navigation';
import { cn } from '@/lib/utils';

export type LotAlertFlag = 'UNDER_INVESTIGATION' | 'RECALLED';

export interface SpecimenChipProps {
  code: string;
  alert?: LotAlertFlag | null;
  /** Defaults to the lot page; pass `null` for a non-interactive chip. */
  href?: string | null;
  className?: string;
}

export function SpecimenChip({ code, alert, href, className }: SpecimenChipProps) {
  const t = useTranslations('chip');
  const recalled = alert === 'RECALLED';
  const investigating = alert === 'UNDER_INVESTIGATION';
  const target = href === undefined ? `/app/lots/${encodeURIComponent(code)}` : href;

  const body = (
    <>
      <span
        aria-hidden
        data-swatch={recalled ? 'recalled' : 'resin'}
        className={cn(
          'relative size-[16px] shrink-0 rounded-xs',
          recalled ? 'bg-saffron' : 'bg-[image:var(--resin-gradient)]',
          target &&
            'transition-transform duration-[var(--dur-2)] ease-[var(--ease-out)] group-hover/chip:rotate-[8deg] reduced:group-hover/chip:rotate-0',
        )}
      >
        {!recalled && (
          <span className="absolute inset-0 overflow-hidden rounded-xs">
            <span
              className={cn(
                'absolute inset-0 bg-[image:var(--resin-highlight)]',
                target &&
                  'transition-transform duration-[var(--dur-2)] ease-[var(--ease-out)] group-hover/chip:translate-x-[3px] reduced:group-hover/chip:translate-x-0',
              )}
            />
          </span>
        )}
        {investigating && (
          <Pulse
            data-testid="investigation-dot"
            className="absolute -right-[3px] -top-[3px] size-[6px] rounded-pill bg-saffron"
          />
        )}
      </span>
      <span className="whitespace-nowrap font-mono text-[12px] font-medium leading-none text-fg">
        {code}
      </span>
      {recalled && (
        <span className="rounded-xs border border-bad-border bg-bad-bg px-[4px] font-mono text-text-2xs leading-[14px] text-bad-fg">
          {t('recalled')}
        </span>
      )}
      {investigating && <span className="sr-only">{t('investigation')}</span>}
    </>
  );

  const classes = cn(
    'inline-flex h-[24px] shrink-0 items-center gap-[6px] whitespace-nowrap rounded-xs border border-border bg-bg-card pl-[4px] pr-[8px] align-middle',
    target && 'group/chip transition-colors duration-[var(--dur-1)] hover:border-fg',
    className,
  );

  return target ? (
    <Link href={target} data-slot="specimen-chip" className={classes}>
      {body}
    </Link>
  ) : (
    <span data-slot="specimen-chip" className={classes}>
      {body}
    </span>
  );
}
