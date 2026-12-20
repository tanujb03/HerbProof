'use client';

// Last-resort boundary (screen 31): the root layout itself failed, so there is no i18n provider or
// stylesheet guarantee. English copy comes from the catalogue; tokens from the stylesheet if loaded.
import en from '@/messages/en.json';

import './globals.css';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="grid min-h-dvh place-items-center bg-bg-canvas p-[24px] text-fg">
        <div
          role="alert"
          className="flex max-w-[420px] flex-col items-center gap-[8px] text-center"
        >
          <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-bad-fg">
            E_INTERNAL
          </span>
          <h1 className="text-text-lg font-semibold">{en.states.error.title}</h1>
          <p className="text-text-sm text-fg-muted">{en.states.error.body}</p>
          <button
            type="button"
            onClick={reset}
            className="mt-[8px] h-[36px] rounded-md bg-fg px-[14px] text-text-sm font-medium text-bg-canvas"
          >
            {en.states.error.retry}
          </button>
        </div>
      </body>
    </html>
  );
}
