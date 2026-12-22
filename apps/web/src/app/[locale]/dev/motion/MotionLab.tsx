'use client';

// The /dev/motion frame: the reduced-motion toggle (OS preference also applies) and the two theme
// columns, each holding the full gallery. Dev-only fixture copy.
import { useState } from 'react';

import { CATALOGUE, MotionPreference, ResinWipeProvider } from '@/components/motion';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

import { MotionGallery } from './MotionGallery';

export function MotionLab() {
  const [reduce, setReduce] = useState(false);
  return (
    <ResinWipeProvider>
      <main className="mx-auto flex max-w-[1600px] flex-col gap-[24px] p-[24px]">
        <header className="flex flex-wrap items-end justify-between gap-[16px]">
          <div>
            <p className="font-mono text-text-2xs uppercase tracking-[0.08em] text-fg-muted">
              DS §5.3 · {CATALOGUE.length} entries
            </p>
            <h1 className="text-text-xl font-semibold">Motion catalogue</h1>
          </div>
          <div className="flex items-center gap-[8px]">
            <Switch
              id="reduce-motion"
              checked={reduce}
              onCheckedChange={setReduce}
              data-testid="reduce-toggle"
            />
            <Label htmlFor="reduce-motion">Reduced motion</Label>
          </div>
        </header>
        <MotionPreference reduce={reduce} className="grid gap-[16px] 2xl:grid-cols-2">
          {(['light', 'dark'] as const).map((theme) => (
            <section
              key={theme}
              data-theme={theme}
              aria-label={`${theme} theme`}
              className="rounded-lg border border-border bg-bg-canvas p-[16px] text-fg"
            >
              <p className="mb-[12px] font-mono text-text-2xs uppercase tracking-[0.08em] text-fg-muted">
                {theme}
              </p>
              <MotionGallery />
            </section>
          ))}
        </MotionPreference>
      </main>
    </ResinWipeProvider>
  );
}
