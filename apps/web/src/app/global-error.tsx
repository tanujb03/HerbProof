'use client';

// Last-resort boundary (screen 31): the root layout itself failed, so there is no i18n provider or
// stylesheet guarantee. English copy comes from the catalogue; tokens from the stylesheet if loaded.
// The catalogue is imported lazily: Next loads this boundary's chunk on every page, and a static
// import put all of en.json (~55 KB) into every first load (10a, passport Lighthouse).
import { useEffect, useState } from 'react';

import './globals.css';

type Copy = { title: string; body: string; retry: string };

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [copy, setCopy] = useState<Copy | null>(null);
  useEffect(() => {
    void import('@/messages/en.json').then((m) => {
      setCopy(m.default.states.error);
    });
  }, []);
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
          <h1 className="text-text-lg font-semibold">{copy?.title}</h1>
          <p className="text-text-sm text-fg-muted">{copy?.body}</p>
          <button
            type="button"
            onClick={reset}
            className="mt-[8px] h-[36px] rounded-md bg-fg px-[14px] text-text-sm font-medium text-bg-canvas"
          >
            {copy?.retry ?? '↻'}
          </button>
        </div>
      </body>
    </html>
  );
}
