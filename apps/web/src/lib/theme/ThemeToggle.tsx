'use client';

// ThemeToggle (P50, DS §4): `pill` (top bar / showcase) or `segmented` (Settings → Profile).
// `onPersist` lets a signed-in shell also save the choice to the profile (profile.update).
import { useTranslations } from 'next-intl';

import { useTheme, type ThemePreference } from './useTheme';

export function ThemeToggle({
  variant = 'pill',
  onPersist,
}: {
  variant?: 'pill' | 'segmented';
  onPersist?: (pref: ThemePreference) => void;
}) {
  const t = useTranslations('theme');
  const { preference, resolved, setTheme } = useTheme();
  const choose = (pref: ThemePreference, el?: HTMLElement) => {
    // MI-32: the new theme is revealed from the toggle's centre.
    const r = el?.getBoundingClientRect();
    setTheme(pref, r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : undefined);
    onPersist?.(pref);
  };

  if (variant === 'pill') {
    const next = resolved === 'dark' ? 'light' : 'dark';
    return (
      <button
        type="button"
        onClick={(e) => {
          choose(next, e.currentTarget);
        }}
        className="rounded-pill border border-border px-[10px] py-[6px] font-mono text-text-2xs text-fg transition-colors duration-[var(--dur-1)] hover:bg-bg-hover"
        aria-label={t(`switchTo.${next}`)}
      >
        {t(`pill.${resolved}`)}
      </button>
    );
  }

  const options: ThemePreference[] = ['light', 'dark', 'system'];
  return (
    <div
      role="radiogroup"
      aria-label={t('label')}
      className="inline-flex rounded-md border border-border bg-bg-card p-[2px]"
    >
      {options.map((o) => (
        <button
          key={o}
          type="button"
          role="radio"
          aria-checked={preference === o}
          onClick={(e) => {
            choose(o, e.currentTarget);
          }}
          className={`h-[28px] rounded-sm px-[12px] text-text-xs font-medium ${
            preference === o ? 'bg-fg text-bg-canvas' : 'text-fg-muted hover:bg-bg-hover'
          }`}
        >
          {t(`option.${o}`)}
        </button>
      ))}
    </div>
  );
}
