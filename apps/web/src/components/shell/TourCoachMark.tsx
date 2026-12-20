'use client';

// TourCoachMark (DS §9.21): a 320 px card tied by a 1 px hud leader line to the highlighted element
// (2 px lime ring, the rest dimmed with the overlay token). "STEP 3 / 9 · FOLLOW THE LOT", title,
// a Kalam hint, Back / Next (Next stays disabled until the real action fires) and "Skip tour".
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';

export interface TourCoachMarkProps {
  anchor: HTMLElement | null;
  step: number;
  total: number;
  title: string;
  hint: string;
  canNext: boolean;
  onBack?: () => void;
  onNext: () => void;
  onSkip: () => void;
}

const CARD_W = 320;
const GAP = 16;

function useRect(el: HTMLElement | null) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!el) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setRect(el.getBoundingClientRect());
      });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    ro?.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
      ro?.disconnect();
    };
  }, [el]);
  return rect;
}

export function TourCoachMark({
  anchor,
  step,
  total,
  title,
  hint,
  canNext,
  onBack,
  onNext,
  onSkip,
}: TourCoachMarkProps) {
  const t = useTranslations('tour');
  const rect = useRect(anchor);
  const vw = typeof window === 'undefined' ? 1440 : window.innerWidth;
  const vh = typeof window === 'undefined' ? 900 : window.innerHeight;
  const below = !rect || rect.bottom + 220 < vh;
  const cardTop = rect
    ? below
      ? rect.bottom + GAP + 24
      : rect.top - GAP - 24 - 200
    : vh / 2 - 100;
  const cardLeft = rect ? Math.min(Math.max(12, rect.left), vw - CARD_W - 12) : vw / 2 - CARD_W / 2;

  return (
    <div className="fixed inset-0 z-50" data-tour-host>
      {rect ? (
        <>
          {/* The ring sits on the real control; its huge shadow is the dimmed rest of the page. */}
          <div
            aria-hidden
            className="pointer-events-none fixed rounded-md outline outline-2 outline-lime shadow-[0_0_0_9999px_var(--overlay)]"
            style={{
              top: rect.top - 4,
              left: rect.left - 4,
              width: rect.width + 8,
              height: rect.height + 8,
            }}
          />
          <svg aria-hidden className="pointer-events-none fixed inset-0 size-full">
            <line
              x1={rect.left + rect.width / 2}
              y1={below ? rect.bottom + 4 : rect.top - 4}
              x2={cardLeft + 24}
              y2={below ? cardTop : cardTop + 200}
              stroke="var(--hud)"
              strokeWidth="1"
            />
          </svg>
        </>
      ) : (
        <div aria-hidden className="pointer-events-none fixed inset-0 bg-overlay" />
      )}
      <section
        role="dialog"
        aria-modal="false"
        aria-labelledby="tour-title"
        className="fixed w-[320px] rounded-lg border border-border bg-bg-card p-[16px] shadow-3"
        style={{ top: cardTop, left: cardLeft }}
      >
        <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-fg-muted">
          {t('header', { n: String(step), total: String(total) })}
        </p>
        <h2 id="tour-title" className="mt-[4px] text-[14px] font-semibold text-fg">
          {title}
        </h2>
        <p className="mt-[4px] font-hand text-[15px] leading-[20px] text-fg-muted">{hint}</p>
        {!canNext && <p className="mt-[8px] text-text-xs text-fg-muted">{t('waiting')}</p>}
        <div className="mt-[12px] flex items-center gap-[8px]">
          <button
            type="button"
            onClick={onSkip}
            className="mr-auto text-text-xs text-fg-muted underline-offset-2 hover:text-fg hover:underline"
          >
            {t('skip')}
          </button>
          {onBack && (
            <Button size="sm" variant="secondary" onClick={onBack}>
              {t('back')}
            </Button>
          )}
          <Button size="sm" variant="primary" disabled={!canNext} onClick={onNext}>
            {step === total ? t('done') : t('next')}
          </Button>
        </div>
      </section>
    </div>
  );
}
