# CLAUDE.md — apps/web (Next.js App Router · Tailwind v4 · shadcn · TanStack · next-intl · R3F)

## Surfaces
- **Workspace** `/app/**`: calm, fast, data-dense. No WebGL except the React Flow graph. Themes light + dark.
- **Showcase** `/`, `/sandbox`, auth, `/p/[slug]` header band, public 404: loud by design. 3D, GSAP, Lenis and Tone.js live **only** here, inside `src/three/` and `(marketing)`.
- The seven "loud moments" (design system §7) are the only places with drama.

## Styling rules (lint-enforced)
- Tokens only: `src/styles/tokens.css` is generated from `docs/design/tokens.json`. Use token utilities (`bg-bg-card`, `text-fg-muted`, `border-border`, `font-mono`, `text-2xs`, `rounded-md`).
- **No raw colours** (`#…`, `rgb(`, `hsl(`) outside `styles/tokens.css` and `src/three/**`. In 3D, read colours from CSS variables at runtime (`useTokenColors`).
- Never `#000`/`#111112` as a surface. Dark mode is the warm night-lab family.
- Radii max 10 px except pills. Shadows only in light mode; dark mode uses borders.
- Devanagari: no uppercase; +0.2em line-height (`.lang-deva`); Unbounded has no Devanagari glyphs, so scale Noto Sans Devanagari 800 to 0.82×.

## Components
- Primitives: `src/components/ui` (shadcn, restyled). Domain: `src/components/domain`. Copilot: `src/components/copilot`. Motion: `src/components/motion`. Shell: `src/components/shell`. States: `src/components/states`.
- Compose pages from these. If a page needs something new, add a component with a test first; no one-off styled divs in pages.
- `MassBalanceBar` and `QtyInput` use `@herbproof/shared` (`checkBalance`, `kgToGrams`). The client never re-implements domain maths.

## Data
- `lib/api/client.ts` only (`apiQuery`, `apiCommand`). Every mutation sends `Idempotency-Key` (uuidv7 per form mount) and `X-Org-Id`.
- TanStack Query keys from `lib/api/queryKeys.ts`; invalidations are listed per command in `features/*/hooks.ts`.
- After a successful command, emit on `lib/commandBus.ts` (the tour and Story mode depend on it).

## Copy and i18n
- Strings live in `messages/{en,hi,mr}.json`. Codes, numbers, units and botanical names are never translated. Western digits everywhere. Dates: `14 Dec 2026`; mono stamps: `14 DEC 2026 · 10:42` (Asia/Kolkata).
- Copy in prompts and specs is **verbatim**. Don't reword it.

## Accessibility
- Real `<button>`/`<a>`/`<label>`; focus is visible (lime ring); status = colour + icon + text; `aria-live` for the Copilot stream, toasts and mass-balance status; touch targets ≥ 44 px under 768 px; canvases `aria-hidden` with DOM equivalents; reduced motion and Lite mode → posters.

## Verification loop for UI prompts
1. Build from the prompt.
2. Open the matching artboard on the **HerbProof Screens** canvas (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw) and compare at 1440 px and 390 px, in light and dark.
3. Run `/verify-ui <route> <Artboard>`.
4. Log any unfixable drift in `docs/progress.md`.

## Performance
- Landing: LCP = poster AVIF; the 3D chunk ≤ 900 KB gz loaded after LCP; DPR ≤ 1.5 mobile / 2 desktop; the canvas pauses off-screen. Lighthouse `/` ≥ 80/95; `/p/[slug]` ≥ 90/95.
- React Flow, Recharts, R3F and Rapier are always `next/dynamic` with `ssr:false`.

## Motion
- Every animation comes from `src/components/motion` (catalogue MI-01…MI-34: built in P56b, MI-33 verdict stamp added in 09c, MI-34 passport reveal (CSS only) in 10a). Do not hand-roll new animations; if a spec needs one that isn't there, stop and ask.
- Animate only transform, opacity, filter, clip-path. Never animate the sidebar/top bar or table layout in `/app`. Every primitive honours `prefers-reduced-motion`.
