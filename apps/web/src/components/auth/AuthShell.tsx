'use client';

// Auth split shell (screens 03, 04): left 480 px form panel on the night-lab canvas with the 24 px
// grid; right panel = the rendered specimen poster (light/dark, `public/posters/`) and an Instrument Serif
// caption. Dark by default: the wrapper carries data-theme="dark" unless the visitor explicitly chose
// light (hp.theme). No WebGL here. < 1024 px the right panel is hidden.
import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSyncExternalStore, type ReactNode } from 'react';

import { FadeUp } from '@/components/motion/FadeUp';
import { Link } from '@/lib/i18n/navigation';
import { THEME_KEY } from '@/lib/theme/themeScript';
import { applyTheme, useTheme } from '@/lib/theme/useTheme';

import { SpecimenPoster } from './SpecimenPoster';

const noopSubscribe = () => () => undefined;

export const AUTH_ROOT_ID = 'hp-auth-root';

// Runs as soon as the wrapper is parsed (first paint, before hydration): light only on an explicit
// choice. Fixed local code, no user input.
const authThemeScript = `(function(){try{if(localStorage.getItem('${THEME_KEY}')==='light'){document.getElementById('${AUTH_ROOT_ID}').dataset.theme='light';}}catch(e){}})();`;

export function AuthShell({ children }: { children: ReactNode }) {
  const t = useTranslations('auth');
  const { preference } = useTheme();
  // false during SSR and hydration, true afterwards (no effect + setState round trip).
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const theme = mounted && preference === 'light' ? 'light' : 'dark';

  return (
    <div
      id={AUTH_ROOT_ID}
      data-theme={mounted ? theme : 'dark'}
      suppressHydrationWarning
      className="flex min-h-dvh bg-bg-canvas text-fg"
    >
      <script dangerouslySetInnerHTML={{ __html: authThemeScript }} />
      <div className="surface-paper relative flex w-full flex-col bg-bg-canvas px-[24px] py-[32px] sm:px-[48px] sm:py-[48px] lg:w-[480px] lg:shrink-0">
        <header className="mx-auto flex w-full max-w-[420px] items-center justify-between lg:max-w-none">
          <Link
            href="/"
            className="inline-flex items-center gap-[2px] font-display text-[15px] font-extrabold tracking-[0.02em] text-fg"
          >
            HERBPROOF
            <span aria-hidden className="size-[7px] translate-y-[-5px] rounded-full bg-lime" />
          </Link>
          <div className="flex items-center gap-[12px]">
            <button
              type="button"
              onClick={() => {
                applyTheme(theme === 'dark' ? 'light' : 'dark');
              }}
              aria-label={t('theme')}
              className="rounded-pill border border-border px-[10px] py-[4px] font-mono text-text-2xs text-fg-muted transition-colors duration-[var(--dur-1)] hover:text-fg"
            >
              {theme === 'dark' ? 'DARK' : 'LIGHT'}
            </button>
            <Link
              href="/"
              aria-label={t('backToSite')}
              className="inline-flex items-center gap-[4px] text-text-sm text-fg-muted hover:text-fg"
            >
              <ArrowLeft aria-hidden className="size-[14px]" />
              {t('site')}
            </Link>
          </div>
        </header>
        <main className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-[40px] lg:max-w-none">
          <FadeUp>{children}</FadeUp>
        </main>
      </div>
      <aside
        aria-label={t('specimenAlt')}
        className="relative hidden flex-1 overflow-hidden bg-frost lg:block"
      >
        <SpecimenPoster alt={t('specimenAlt')} />
        {/* A soft scrim keeps the caption legible over the poster in both themes. */}
        <span
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-[40%] bg-gradient-to-t from-frost/90 to-transparent"
        />
        <p className="absolute bottom-[48px] left-[48px] max-w-[24ch] font-serif text-[32px] italic leading-[1.15] text-fg">
          {t('caption')}
        </p>
      </aside>
    </div>
  );
}
