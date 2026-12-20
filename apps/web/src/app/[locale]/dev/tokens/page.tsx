// /dev/tokens (P50): every colour token in both themes side by side, the type ramp, spacing and
// radii, for visual comparison with the Design System. Not available in production.
import { notFound } from 'next/navigation';

const COLORS = [
  'ink',
  'olive',
  'stone',
  'cream',
  'lime',
  'lime-hover',
  'saffron',
  'saffron-hover',
  'resin',
  'resin-light',
  'resin-deep',
  'root-brown',
  'bg-canvas',
  'bg-card',
  'bg-subtle',
  'bg-hover',
  'bg-deep',
  'border',
  'divider',
  'fg',
  'fg-muted',
  'fg-faint',
  'ok-fg',
  'ok-bg',
  'ok-border',
  'bad-fg',
  'bad-bg',
  'bad-border',
  'inv-bg',
  'warn-fg',
  'warn-bg',
  'warn-border',
  'neutral-fg',
  'neutral-bg',
  'neutral-border',
  'reported-fg',
  'reported-bg',
  'reported-border',
  'paper',
  'frost',
  'hud',
  'hand-ink',
  'sidebar-bg',
  'contour',
  'overlay',
  'readout-bg',
] as const;

const TYPE = [
  ['text-text-2xs', 'text-2xs 11/16'],
  ['text-text-xs', 'text-xs 12/16'],
  ['text-text-sm', 'text-sm 13/20'],
  ['text-text-base', 'text-base 14/22'],
  ['text-text-md', 'text-md 16/24'],
  ['text-text-lg', 'text-lg 18/26'],
  ['text-text-xl', 'text-xl 22/28'],
  ['text-text-2xl', 'text-2xl 28/34'],
  ['text-text-num-lg font-mono', 'num-lg 36/40 · 120.000'],
  ['text-display-lg font-display', 'display-lg 64'],
] as const;

const SPACE = [2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 128];
const RADII = ['xs', 'sm', 'md', 'lg', 'pill'] as const;

function Swatches({ theme }: { theme: 'light' | 'dark' }) {
  return (
    <section
      data-theme={theme}
      className="rounded-lg border border-border bg-bg-canvas p-[20px] text-fg"
    >
      <p className="k mb-[12px]">{theme}</p>
      <div className="grid grid-cols-2 gap-[8px] sm:grid-cols-3">
        {COLORS.map((c) => (
          <div key={c} className="flex items-center gap-[8px]">
            <span
              className="h-[28px] w-[28px] shrink-0 rounded-sm border border-border"
              style={{ background: `var(--${c})` }}
            />
            <span className="font-mono text-text-2xs">--{c}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function TokensPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <main className="mx-auto flex max-w-[1440px] flex-col gap-[32px] p-[24px]">
      <h1 className="text-text-xl font-semibold">Tokens</h1>
      <div className="grid gap-[16px] lg:grid-cols-2">
        <Swatches theme="light" />
        <Swatches theme="dark" />
      </div>
      <section className="flex flex-col gap-[8px]">
        <p className="k">Type</p>
        {TYPE.map(([cls, label]) => (
          <p key={label} className={cls}>
            {label}
          </p>
        ))}
        <p className="font-serif text-text-2xl italic">Instrument Serif (showcase)</p>
        <p className="font-hand text-hand-lg">Kalam (showcase)</p>
        <p className="lang-deva text-text-md" lang="hi">
          अश्वगंधा · शतावरी · गुळवेल
        </p>
      </section>
      <section className="flex flex-col gap-[8px]">
        <p className="k">Spacing</p>
        {SPACE.map((s) => (
          <div key={s} className="flex items-center gap-[12px]">
            <span className="w-[48px] font-mono text-text-2xs">{s}</span>
            <span className="h-[8px] bg-fg" style={{ width: `var(--space-${String(s)})` }} />
          </div>
        ))}
      </section>
      <section className="flex flex-wrap gap-[16px]">
        <p className="k w-full">Radii</p>
        {RADII.map((r) => (
          <div
            key={r}
            className="flex h-[64px] w-[96px] items-center justify-center border border-border bg-bg-card font-mono text-text-2xs"
            style={{ borderRadius: `var(--radius-${r})` }}
          >
            {r}
          </div>
        ))}
      </section>
    </main>
  );
}
