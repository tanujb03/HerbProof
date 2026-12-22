// Static specimen poster for the auth panel (screen 03). P87 renders the real AVIF poster
// (`public/auth/specimen.avif`); until then this placeholder draws the resin block with the resin
// gradient, the ashwagandha root sketch inside it, HUD corner brackets and the two readouts.
// Crossfades in over 400 ms (CSS `poster-in` in motion.css; reduced motion → instant).
import { cn } from '@/lib/utils';

export function SpecimenPoster({ alt, className }: { alt: string; className?: string }) {
  return (
    <figure
      role="img"
      aria-label={alt}
      className={cn('poster-in relative h-[70%] max-h-[640px] aspect-[3/4]', className)}
    >
      {/* HUD corner brackets */}
      {(
        [
          'left-0 top-0 border-l border-t',
          'right-0 top-0 border-r border-t',
          'bottom-0 left-0 border-b border-l',
          'bottom-0 right-0 border-b border-r',
        ] as const
      ).map((pos) => (
        <span key={pos} aria-hidden className={cn('absolute size-[16px] border-hud', pos)} />
      ))}
      <div className="absolute inset-[32px] overflow-hidden rounded-lg bg-[image:var(--resin-highlight),var(--resin-gradient)] opacity-95">
        <span
          aria-hidden
          className="absolute inset-[12%] bg-root-brown/80 [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain]"
          style={{ maskImage: 'url(/sketches/ashwagandha-plant.svg)' }}
        />
      </div>
      <figcaption
        aria-hidden
        className="absolute -bottom-[28px] left-[32px] right-[32px] flex justify-between font-mono text-text-2xs tracking-[0.08em] text-fg-muted"
      >
        <span>LOT-2026-000123</span>
        <span className="text-fg">● VERIFIED</span>
      </figcaption>
    </figure>
  );
}
