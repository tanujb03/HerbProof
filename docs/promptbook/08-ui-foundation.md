<!-- GENERATED from docs/promptbook/src/08-ui-foundation.md by tools/build-promptbook.py. Do not edit. -->
# Chapter 08 · UI foundation (run on 14 Dec, before the first screen)

### P50 · Tokens, fonts, themes, lint guard
**When:** Day 5 morning (14 Dec) · **Design:** design system §2–§5 · **Depends on:** P04

**Goal:** the visual base that every screen uses: two themes (light paper / dark night lab), six font families, and a lint rule that forbids raw colours.

**Do exactly this:**
1. Copy `docs/design/tokens.css` **verbatim** to `apps/web/src/styles/tokens.css`. Do not edit the copy; regenerate it with `python tools/build-tokens-css.py` when `tokens.json` changes. Here is the exact content as of this prompt, for verification:

```css
/* HerbProof Specimen tokens — generated from docs/design/tokens.json by tools/build-tokens-css.py. Do not edit by hand. */

@theme {
  --color-ink: var(--ink);
  --color-olive: var(--olive);
  --color-stone: var(--stone);
  --color-cream: var(--cream);
  --color-lime: var(--lime);
  --color-lime-hover: var(--lime-hover);
  --color-saffron: var(--saffron);
  --color-saffron-hover: var(--saffron-hover);
  --color-resin: var(--resin);
  --color-resin-light: var(--resin-light);
  --color-resin-deep: var(--resin-deep);
  --color-root-brown: var(--root-brown);
  --color-bg-canvas: var(--bg-canvas);
  --color-bg-card: var(--bg-card);
  --color-bg-subtle: var(--bg-subtle);
  --color-bg-hover: var(--bg-hover);
  --color-bg-deep: var(--bg-deep);
  --color-border: var(--border);
  --color-divider: var(--divider);
  --color-fg: var(--fg);
  --color-fg-muted: var(--fg-muted);
  --color-fg-faint: var(--fg-faint);
  --color-ok-fg: var(--ok-fg);
  --color-ok-bg: var(--ok-bg);
  --color-ok-border: var(--ok-border);
  --color-bad-fg: var(--bad-fg);
  --color-bad-bg: var(--bad-bg);
  --color-bad-border: var(--bad-border);
  --color-inv-bg: var(--inv-bg);
  --color-warn-fg: var(--warn-fg);
  --color-warn-bg: var(--warn-bg);
  --color-warn-border: var(--warn-border);
  --color-neutral-fg: var(--neutral-fg);
  --color-neutral-bg: var(--neutral-bg);
  --color-neutral-border: var(--neutral-border);
  --color-reported-fg: var(--reported-fg);
  --color-reported-bg: var(--reported-bg);
  --color-reported-border: var(--reported-border);
  --color-paper: var(--paper);
  --color-frost: var(--frost);
  --color-hud: var(--hud);
  --color-hand-ink: var(--hand-ink);
  --color-sidebar-bg: var(--sidebar-bg);
  --color-contour: var(--contour);
  --color-overlay: var(--overlay);
  --color-readout-bg: var(--readout-bg);
  --font-sans: "Geist", "Noto Sans Devanagari", system-ui, sans-serif;
  --font-display: "Unbounded", "Noto Sans Devanagari", system-ui, sans-serif;
  --font-mono: "Geist Mono", "Noto Sans Devanagari", ui-monospace, monospace;
  --font-serif: "Instrument Serif", "Noto Serif Devanagari", Georgia, serif;
  --font-hand: "Kalam", cursive;
  --text-display-xxl: 220px;
  --text-display-xxl--line-height: 0.86;
  --text-display-xl: 112px;
  --text-display-xl--line-height: 0.92;
  --text-display-lg: 64px;
  --text-display-lg--line-height: 1.0;
  --text-stat: 88px;
  --text-stat--line-height: 1.0;
  --text-serif-xl: 80px;
  --text-serif-xl--line-height: 1.05;
  --text-hand-lg: 28px;
  --text-hand-lg--line-height: 1.1;
  --text-text-xs: 12px;
  --text-text-xs--line-height: 16px;
  --text-text-sm: 13px;
  --text-text-sm--line-height: 20px;
  --text-text-base: 14px;
  --text-text-base--line-height: 22px;
  --text-text-md: 16px;
  --text-text-md--line-height: 24px;
  --text-text-lg: 18px;
  --text-text-lg--line-height: 26px;
  --text-text-xl: 22px;
  --text-text-xl--line-height: 28px;
  --text-lead: 21px;
  --text-lead--line-height: 1.5;
  --text-text-2xs: 11px;
  --text-text-2xs--line-height: 16px;
  --text-mono-sm: 13px;
  --text-mono-sm--line-height: 20px;
  --text-text-2xl: 28px;
  --text-text-2xl--line-height: 34px;
  --text-text-num-lg: 36px;
  --text-text-num-lg--line-height: 40px;
  --radius-xs: 2px;
  --radius-sm: 4px;
  --radius-md: 6px;
  --radius-lg: 10px;
  --radius-pill: 999px;
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);
  --ease-in: cubic-bezier(0.7, 0, 0.84, 0);
}

:root, [data-theme="light"] {
  --ink: #111112;
  --olive: #2D3126;
  --stone: #7F8177;
  --cream: #F4F3F0;
  --lime: #D2FF00;
  --lime-hover: #C2EE00;
  --saffron: #FF6A13;
  --saffron-hover: #F25E07;
  --resin: #E8A33D;
  --resin-light: #F6D08A;
  --resin-deep: #B9741C;
  --root-brown: #6B4A2B;
  --bg-canvas: #F4F3F0;
  --bg-card: #FBFAF7;
  --bg-subtle: #ECEAE4;
  --bg-hover: #E0DDD4;
  --bg-deep: #FBFAF7;
  --border: #CFCBBF;
  --divider: #E0DDD4;
  --fg: #111112;
  --fg-muted: #55574F;
  --fg-faint: #B4B5AC;
  --ok-fg: #3F5C00;
  --ok-bg: #EEFFB0;
  --ok-border: #B8E000;
  --bad-fg: #A33700;
  --bad-bg: #FFE6D6;
  --bad-border: #FF9A5C;
  --inv-bg: #FFF1E8;
  --warn-fg: #7A4E00;
  --warn-bg: #FCEFD6;
  --warn-border: #E8A33D;
  --neutral-fg: #55574F;
  --neutral-bg: #ECEAE4;
  --neutral-border: #CFCBBF;
  --reported-fg: #2D3126;
  --reported-bg: #E0DDD4;
  --reported-border: #B4B5AC;
  --paper: #F1EFE8;
  --frost: #DDE6E3;
  --hud: rgba(17,17,18,0.55);
  --hand-ink: #2D3126;
  --sidebar-bg: #2D3126;
  --contour: rgba(17,17,18,0.07);
  --overlay: rgba(17,17,18,0.5);
  --readout-bg: rgba(17,17,18,0.72);
  --shadow-1: 0 1px 0 rgba(17,17,18,0.06);
  --shadow-2: 0 12px 32px -16px rgba(17,17,18,0.28);
  --shadow-3: 0 24px 64px -24px rgba(17,17,18,0.45);
  color-scheme: light;
}

[data-theme="dark"] {
  --ink: #111112;
  --olive: #2D3126;
  --stone: #7F8177;
  --cream: #F4F3F0;
  --lime: #D2FF00;
  --lime-hover: #C2EE00;
  --saffron: #FF6A13;
  --saffron-hover: #F25E07;
  --resin: #E8A33D;
  --resin-light: #F6D08A;
  --resin-deep: #B9741C;
  --root-brown: #6B4A2B;
  --bg-canvas: #14160F;
  --bg-card: #1C1F16;
  --bg-subtle: #262A1E;
  --bg-hover: #2E3325;
  --bg-deep: #0F110B;
  --border: #383D2E;
  --divider: #2E3325;
  --fg: #EDEBE3;
  --fg-muted: #B3B5A6;
  --fg-faint: #5A5F4C;
  --ok-fg: #D2FF00;
  --ok-bg: rgba(210,255,0,0.12);
  --ok-border: rgba(210,255,0,0.35);
  --bad-fg: #FF8A47;
  --bad-bg: rgba(255,106,19,0.14);
  --bad-border: rgba(255,106,19,0.45);
  --inv-bg: rgba(255,106,19,0.08);
  --warn-fg: #F0BE6A;
  --warn-bg: rgba(232,163,61,0.14);
  --warn-border: rgba(232,163,61,0.4);
  --neutral-fg: #B4B5AC;
  --neutral-bg: #262A1E;
  --neutral-border: #383D2E;
  --reported-fg: #EDEBE3;
  --reported-bg: #262A1E;
  --reported-border: #4A4D44;
  --paper: #14160F;
  --frost: #1D2420;
  --hud: rgba(237,235,227,0.5);
  --hand-ink: #D2FF00;
  --sidebar-bg: #0F110B;
  --contour: rgba(244,243,240,0.06);
  --overlay: rgba(11,11,12,0.6);
  --readout-bg: rgba(17,17,18,0.72);
  --shadow-1: none;
  --shadow-2: none;
  --shadow-3: none;
  color-scheme: dark;
}

:root {
  --space-2: 2px;
  --space-4: 4px;
  --space-6: 6px;
  --space-8: 8px;
  --space-12: 12px;
  --space-16: 16px;
  --space-20: 20px;
  --space-24: 24px;
  --space-32: 32px;
  --space-40: 40px;
  --space-48: 48px;
  --space-64: 64px;
  --space-80: 80px;
  --space-96: 96px;
  --space-128: 128px;
  --dur-1: 120ms;
  --dur-2: 180ms;
  --dur-3: 240ms;
  --dur-4: 400ms;
  --dur-5: 700ms;
  --dur-6: 1200ms;
  --layout-sidebar: 248px;
  --layout-sidebar-collapsed: 64px;
  --layout-topbar: 56px;
  --layout-copilot: 520px;
  --layout-content-max: 1440px;
  --control-h: 36px;
  --row-h: 40px;
  --deva-display-scale: 0.82;
  --resin-gradient: linear-gradient(135deg, var(--resin-light) 0%, var(--resin) 45%, var(--resin-deep) 100%);
  --resin-highlight: radial-gradient(60% 50% at 30% 25%, rgba(255, 255, 255, 0.55), transparent 70%);
}

/* surface recipe: paper + grid + grain (showcase) */
.surface-paper { background-color: var(--paper); background-image: linear-gradient(var(--divider) 1px, transparent 1px), linear-gradient(90deg, var(--divider) 1px, transparent 1px); background-size: 24px 24px; }
[data-theme="light"] .surface-paper { background-image: linear-gradient(rgba(17,17,18,.045) 1px, transparent 1px), linear-gradient(90deg, rgba(17,17,18,.045) 1px, transparent 1px); }
[data-theme="dark"] .surface-paper { background-image: linear-gradient(rgba(237,235,227,.04) 1px, transparent 1px), linear-gradient(90deg, rgba(237,235,227,.04) 1px, transparent 1px); }
::selection { background: var(--lime); color: var(--ink); }
:focus-visible { outline: 2px solid var(--lime); outline-offset: 2px; box-shadow: 0 0 0 4px var(--ink); }
.tnum { font-feature-settings: "tnum" 1, "zero" 1; }
:lang(hi), :lang(mr), .lang-deva { line-height: calc(1em * 1.5 + 0.2em); }
@property --angle { syntax: "<angle>"; initial-value: 0deg; inherits: false; }
.activation-ring { background: conic-gradient(from var(--angle), var(--lime), var(--resin), var(--saffron), var(--lime)); animation: hp-spin 2.4s linear infinite; }
@keyframes hp-spin { to { --angle: 360deg; } }
.investigation-pulse::after { content: ""; position: absolute; inset: 0; border-radius: 999px; border: 2px solid var(--saffron); animation: hp-pulse 1.6s var(--ease-out) infinite; }
@keyframes hp-pulse { from { transform: scale(1); opacity: .5; } to { transform: scale(2.2); opacity: 0; } }
.synthetic-stripes { background-image: repeating-linear-gradient(135deg, var(--bg-subtle) 0 6px, var(--bg-hover) 6px 12px); }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0ms !important; animation-iteration-count: 1 !important; transition-duration: 0ms !important; scroll-behavior: auto !important; }
  .investigation-pulse::after { animation: none; opacity: .5; transform: scale(1.6); }
  .activation-ring { animation: none; }
}
```

2. `apps/web/src/styles/globals.css`:
   - `@import "tailwindcss"; @import "./tokens.css";`;
   - base layer: `html { background: var(--bg-canvas); color: var(--fg); }`, `body { font-family: var(--font-sans); font-size: 14px; line-height: 22px; -webkit-font-smoothing: antialiased; }`;
   - the `.k` utility (mono 11/16, 0.08em, uppercase, `fg-muted`) scoped so uppercase applies only `:lang(en)`.
3. Fonts in `src/app/fonts.ts` with `next/font/google` (`display: 'swap'`, subsets latin, and `devanagari` where offered). Expose each as a CSS variable on `<html>` (override the token stacks by setting `--font-sans: var(--font-geist), "Noto Sans Devanagari", system-ui, sans-serif` etc. in `globals.css`):
   - Geist 400/500/600;
   - Geist Mono 400/500;
   - Unbounded 600/800;
   - Instrument Serif 400 normal+italic;
   - Kalam 400 (latin + devanagari);
   - Noto Sans Devanagari 400/500/800;
   - Noto Serif Devanagari 400.
   Showcase-only families (Unbounded, Instrument Serif, Kalam) load **only** in the `(marketing)` layout, not in `/app`, except Kalam, which `/app` lazy-loads when the tour is active.
4. Theme handling, `src/lib/theme/`:
   - `ThemeScript` runs inline in `<head>` before paint. It reads `localStorage['hp.theme']` (`light|dark|system`, default `system`), resolves `system` with `matchMedia('(prefers-color-scheme: dark)')`, sets `document.documentElement.dataset.theme`, and listens for system changes while in `system` mode.
   - `useTheme()` hook + `<ThemeToggle variant="pill|segmented" />`. The pill shows `LIGHT · SWITCH TO DARK` / `DARK · SWITCH TO LIGHT` (mono 11, 1 px `border`, radius pill, padding 6 10); the segmented variant shows Light / Dark / System (Settings → Profile).
   - Persist to `localStorage` and, when signed in, to the profile (`user.theme`; add the column in an API migration: `theme text default 'system'`).
5. Tailwind usage rule: use token-backed utilities (`bg-bg-card`, `text-fg-muted`, `border-border`, `font-mono`, `text-2xs`, `rounded-md`…). Map `rounded-md` → `--radius-md` in `@theme` if Tailwind's defaults differ.
6. **Lint guard**: add to `@herbproof/eslint-config/next` a custom rule `herbproof/no-raw-colors` (a regex on string literals and JSX style values) that flags `#[0-9a-fA-F]{3,8}\b`, `rgb(`, `rgba(` and `hsl(` in `apps/web/src/**` except `styles/tokens.css` and files under `src/three/**` (3D materials read token values at runtime via `getComputedStyle`; see P87). Also flag Tailwind arbitrary colours `\[(#|rgb)`.
7. A `/dev/tokens` page (only when `NODE_ENV !== 'production'`): swatches of every colour token in both themes side by side, the type ramp, the spacing scale and radii. Used for visual verification.

**Verification only:** compare `/dev/tokens` against the Design System "HerbProof Specimen" (Colors / Typography views).
**Acceptance:** toggling the theme flips every token with no flash on reload; lint fails on a test file containing `color: '#fff'`; `pnpm --filter @herbproof/web build` passes.
**Do not:** use `#000`/`#111112` as any surface; add colours outside tokens.json.
**Commit:** `feat(web): design tokens, fonts, light/dark themes, raw-colour lint rule [DS §2–§5]`

---

### P51 · Primitives (shadcn/ui) restyled to Specimen
**When:** 14 Dec · **Depends on:** P50

**Do exactly this:**
1. `pnpm dlx shadcn@latest init`: style "new-york", base colour neutral, CSS variables on, components path `src/components/ui`. Then add button, input, textarea, select, checkbox, radio-group, switch, label, dialog, sheet, popover, dropdown-menu, tooltip, tabs, command, separator, skeleton, scroll-area and sonner.
2. Delete the CSS variables shadcn generated and point every component at our tokens. Apply each spec below **exactly** (sizes, colours, states):

> **Inlined design-system section — 9.1 Button**

##### 9.1 Button
| Variant | Light theme | Dark theme | Use |
|---|---|---|---|
| `primary` | bg `#111112`, text `#F4F3F0`, hover bg `#242622` | bg `#F4F3F0`, text `#111112`, hover `#E0DDD4` | Main action per view (max 1) |
| `accent` | bg `#D2FF00`, text `#111112`, hover bg `#C2EE00` | same | Showcase CTAs, "Confirm" in Copilot |
| `secondary` | bg `#FBFAF7`, 1 px border `#CFCBBF`, text `#111112`, hover bg `#ECEAE4` | bg `#1A1B1A`, border `#34372F`, text `#F4F3F0` | Secondary actions |
| `ghost` | transparent, text `#111112`, hover bg `#ECEAE4` | text `#F4F3F0`, hover `#242622` | Toolbars, icon buttons |
| `danger` | bg `#FF6A13`, text `#111112`, hover `#F25E07` | same | Reject, recall, raise investigation |
| `link` | text `#111112` underline 1 px offset 3 px; hover decoration lime 2 px | cream | Inline |
- Sizes: `sm` 28 px h, 12 px x-pad, text-xs 500 · `md` 36 px, 14 px pad, text-base 500 · `lg` 44 px, 18 px pad, text-md 500 · `icon` 36 × 36.
- Radius `--radius-md`. Press: `scale(.98)` 120 ms. Loading: a spinner (lucide `loader-2`, spin 0.8 s) replaces the leading icon, the label stays, and the button is `aria-busy`.
- **Showcase CTA arrow**: accent buttons on showcase pages end with `→`, which slides 4 px right on hover (180 ms).


> **Inlined design-system section — 9.2 Inputs**

##### 9.2 Inputs
- Height 36 (44 on touch), radius 4, border `#CFCBBF`, bg `#FBFAF7`, text-base. Placeholder `#55574F` at 70%. Focus: the global lime focus ring; border becomes `#111112`.
- Error: border `#FF6A13`, helper text `#A33700` text-xs with `alert-circle` 14 px. Disabled: bg `#ECEAE4`, text `#55574F`.
- Labels: text-xs 500 `#111112`, 6 px above the field. Required marker: `·` in saffron after the label plus `aria-required`.
- **QtyInput**: mono font, right-aligned, suffix unit chip (`kg`/`q`) inside on the right (bg `#ECEAE4`, 2 px radius, mono 11). Up to 3 decimals in kg. It shows the grams conversion below as helper text: `= 120,000 g`.


> **Inlined design-system section — 9.13 Tabs**

##### 9.13 Tabs
- Text-sm 500 `#55574F`; active `#111112` with a 2 px lime underline (slides). Height 40, gap 24. A count badge (mono 11 in a `#ECEAE4` pill) is optional.


> **Inlined design-system section — 9.15 Toasts**

##### 9.15 Toasts (sonner)
- Bottom-right, 360 px wide, bg `#111112`, text `#F4F3F0`, radius 6, a left 3 px status bar (lime/saffron/resin), 400 ms enter from the right. Duration 5 s; errors 8 s with a "Copy error code" action.
- **Achievement toast** (Bruno B-2): lime bg, ink text, Unbounded 600 14 px title, an 18 px trophy icon, spring enter. Sandbox only.


> **Inlined design-system section — 9.16 Dialog and Sheet**

##### 9.16 Dialog and Sheet
- Dialog: max-w 520, radius 10, shadow-3, padding 24; overlay `rgba(17,17,18,.5)` + 2 px blur.
- Sheet (right): 480 px, used for node details and evidence preview.


> **Inlined design-system section — 9.17 Command palette**

##### 9.17 Command palette (⌘K)
- cmdk. 640 px wide, top 20vh, input 48 px text-md, groups (Lots, Orders, Reviews, Actions, Navigate) with mono group labels. Items show an icon and label with a shortcut on the right in a mono 11 keycap style (border hairline, radius 4, padding 2 6).

3. Button variants in `cva`: `primary | accent | secondary | ghost | danger | link`; sizes `sm | md | lg | icon`; a `loading` prop (spinner replaces the leading icon, `aria-busy`). The accent showcase variant renders a trailing `→` that moves 4 px on hover over `--dur-2`.
4. Focus: rely on the global `:focus-visible` ring from tokens.css; remove shadcn's `ring-*` classes.
5. Add `src/components/ui/__stories__/` **or** a `/dev/ui` page that renders every variant in both themes (choose the `/dev/ui` page; there is no Storybook, to keep deps light).

**Acceptance:** `/dev/ui` matches the Button, Inputs, Tabs, Toasts, Dialog and Command cards of the Design System in both themes.
**Commit:** `feat(web): shadcn primitives restyled to Specimen tokens [DS §9]`

---

### P52 · Domain components I (quantities and status)
**When:** 14 Dec · **Depends on:** P51

**Build these in `src/components/domain/`, each with a Vitest + Testing Library test. Follow each spec exactly:**

> **Inlined design-system section — 9.3 Readout**

##### 9.3 Readout (`components/domain/Readout.tsx`)
- Layout: label on top (text-2xs mono uppercase `#55574F`), value below (mono 500, size prop `sm`=13, `md`=16, `lg`=28, `xl`=36, tnum). Optional unit suffix in `#55574F`.
- Optional `leader` prop: renders a 1 px line (SVG) from a dot (4 px) to the label.
- Value changes animate with Scramble (codes) or NumberRoll (numbers).


> **Inlined design-system section — 9.4 SpecimenChip**

##### 9.4 SpecimenChip (lot code chip)
- Inline-flex, height 24, padding 0 8 0 4, radius 2, border 1 px `#CFCBBF`, bg `#FBFAF7`.
- Left: a 16 × 16 **resin swatch** (resin gradient + highlight, radius 2). Then the code in mono 12 / 500 `#111112`.
- If there is an investigation flag: a saffron dot (6 px) at the swatch's top-right with the pulse.
- If recalled: the swatch becomes solid `#FF6A13` and a `RECALLED` micro-badge (text-2xs mono, saffron light style) follows the code. Never strike through codes; they must stay legible.
- Hover: border `#111112`. Click → `/app/lots/[code]`.


> **Inlined design-system section — 9.5 StatusBadge**

##### 9.5 StatusBadge
- Height 22, padding 0 8, radius 4, text-xs 500, icon 14 left, colours from §2.3. For lot status, transfer status, test order status, result status, review status, evaluation verdict.
- Text is a localised label from `messages/*.json` (`status.lot.ACTIVE`…), never the enum literal.


> **Inlined design-system section — 9.6 EvidenceBadge**

##### 9.6 EvidenceBadge
- From §2.4. Height 20, text-2xs mono uppercase, icon 12.


> **Inlined design-system section — 9.7 MassBalanceBar**

##### 9.7 MassBalanceBar
- Full-width row, height 56, radius 6, border hairline, bg `#FBFAF7`, padding 12 16.
- Left: `IN` readout (sum of inputs). Middle: a horizontal stacked bar 8 px tall with segments for outputs (ink), losses by category (resin, with hatch pattern per category), and samples (stone). A remaining/over segment is either an empty dashed outline (under) or saffron overflow beyond 100% (over). Right: `OUT + LOSS` readout.
- Status pill on the far right: `BALANCED` (lime light style) / `UNDER 2.500 kg` (resin) / `OVER 0.750 kg` (saffron).
- Updates live as the user types (debounced 100 ms) with NumberRoll. `aria-live="polite"` announces the status change.


> **Inlined design-system section — 9.8 DispositionAllocator**

##### 9.8 DispositionAllocator
- Three rows: ACCEPT (lime dot), QUARANTINE (resin dot), REJECT (saffron dot). Each row has a label and a QtyInput, plus a mini bar showing that row's share.
- Footer: `UNDER REVIEW 179.500 kg` and `REMAINING 0.000 kg`. Remaining is coloured lime at 0, resin above 0, saffron below 0.
- The decide button stays disabled until remaining = 0.000 and a reason has ≥ 10 characters.


> **Inlined design-system section — 2.3 Semantic status colours**

##### 2.3 Semantic status colours (meet WCAG AA at the sizes used)
| Status | Light: text / bg / border | Dark: text / bg / border | Icon (lucide) |
|---|---|---|---|
| `conforming`, `verified`, `active`, `pass` | `#3F5C00` / `#EEFFB0` / `#B8E000` | `#D2FF00` / `rgba(210,255,0,.12)` / `rgba(210,255,0,.35)` | `check-circle-2` |
| `nonConforming`, `fail`, `rejected`, `recalled` | `#A33700` / `#FFE6D6` / `#FF9A5C` | `#FF8A47` / `rgba(255,106,19,.14)` / `rgba(255,106,19,.45)` | `x-octagon` |
| `investigation` | `#A33700` / `#FFF1E8` / dashed `#FF6A13` | `#FF8A47` / `rgba(255,106,19,.08)` / dashed `#FF6A13` | `radar` (pulsing dot) |
| `missing`, `inconclusive`, `pending`, `inTransit`, `quarantined` | `#7A4E00` / `#FCEFD6` / `#E8A33D` | `#F0BE6A` / `rgba(232,163,61,.14)` / `rgba(232,163,61,.4)` | `hourglass` / `help-circle` / `truck` / `lock` |
| `draft`, `notTested`, `neutral`, `depleted` | `#55574F` / `#ECEAE4` / `#CFCBBF` | `#B4B5AC` / `#242622` / `#34372F` | `circle-dashed` |
| `reported` (REPORT_ONLY) | `#2D3126` / `#E0DDD4` / `#B4B5AC` | `#F4F3F0` / `#242622` / `#4A4D44` | `file-text` |
| `synthetic` (demo badge) | `#55574F` on diagonal stripes `#ECEAE4/#E0DDD4` | `#B4B5AC` on stripes `#1A1B1A/#242622` | `flask-conical` |


> **Inlined design-system section — 2.4 Evidence badges**

##### 2.4 Evidence badges (fixed, used everywhere a value is shown)
| Badge | Meaning | Style |
|---|---|---|
| `Declared` | Typed by the supplying org | Stone outline, `pencil-line` icon |
| `Lab-signed` | From a SIGNED result set | Lime fill (light: `#EEFFB0` bg / `#3F5C00` text), `badge-check` icon |
| `QA-decided` | From a DECIDED QA review | Ink fill / cream text, `gavel` icon |
| `Synthetic` | Sandbox data | Striped (see above), `flask-conical` icon |


**Extra contracts:**
- `QtyInput` (in `domain/`): `value: string` (kg text), `onChange(kgText, grams: bigint|null)`; unit switch kg/q; helper `= 120,000 g` (Indian digit grouping via `Intl.NumberFormat('en-IN')`); invalid → `aria-invalid` + message from `messages` (`qty.tooManyDecimals`, `qty.negative`); uses `kgToGrams` from shared. Tests: typing `120.5` → 120500n; `1.2345` → error.
- `MassBalanceBar` calls `checkBalance` from `@herbproof/shared` (the same function as the server); props `{ inG, outputs: {g, kind:'output'|'loss'|'sample', category?}[] }`; exposes `onStatusChange(status)` so forms can gate submit.
- `DispositionAllocator` controlled component: `{ underReviewG, value: {accept, quarantine, reject} grams, onChange, reason, onReasonChange }` and `isValid`.
- `StatusBadge` takes `{ kind: 'lot'|'transfer'|'order'|'result'|'review'|'verdict'|'alert', value }` and maps to family + icon + i18n label.

**Acceptance:** component tests green; `/dev/ui` shows each component in both themes matching the Design System cards (Readout, SpecimenChip, StatusBadge, EvidenceBadge, MassBalanceBar, DispositionAllocator).
**Commit:** `feat(web): domain components — readout, chips, badges, qty, mass balance, allocator [DS §9.3–§9.8]`

---

### P53 · Domain components II (tables, graph, timeline, states, motion)
**When:** 14 Dec · **Depends on:** P52

> **Inlined design-system section — 9.9 SpecEvalTable**

##### 9.9 SpecEvalTable
- Columns: Parameter (name + code in mono 11), Result (mono, value + unit, with `< LOQ` handling), Limit (mono, e.g. `≤ 10.0 ppm`), Verdict (StatusBadge), Rule (text-xs `#55574F`, e.g. `MAX ≤ 10.0 · v2`).
- Row height 40. NON_CONFORMING rows get a 3 px saffron left border and a `#FFF1E8` bg. MISSING rows get a resin left border.
- Header: overall verdict as a large chip (PASS lime / FAIL saffron / INCOMPLETE resin) + "Spec v2 · pinned on TO-2026-000041".


> **Inlined design-system section — 9.10 Timeline**

##### 9.10 Timeline (lot history)
- A vertical rail at 1 px `#CFCBBF` 16 px from the left. Event node: an 8 px circle (fill by event kind: lime=signed/decided, ink=operation, resin=transfer, saffron=investigation/recall, stone=draft/amend).
- Each event shows: a title in text-sm 500, an actor and org in text-xs `#55574F`, a time in mono 11 to the right (`14 DEC 2026 · 10:42`), `via COPILOT` as a lime-outline micro-badge when applicable, and expandable before/after JSON (mono 12, collapsed by default).


> **Inlined design-system section — 9.11 LineageGraph**

##### 9.11 LineageGraph (React Flow)
- Background: contour-line pattern (SVG pattern, §2.5) plus a 24 px dot grid at `#E0DDD4`.
- **Node**: 220 × 76, radius 6, bg `#FBFAF7`, border 1 px `#CFCBBF`, shadow-1.
  - Row 1: SpecimenChip + StatusBadge (sm).
  - Row 2: material in text-xs, `120.000 kg` in mono 13, holder org in text-xs `#55574F`.
  - Focus node: 2 px ink border + lime 4 px top bar.
  - Flagged node: dashed saffron border + pulse dot.
  - Recalled node: saffron 4 px top bar.
- **Edge**: smoothstep, 1.5 px `#7F8177`, label = qty in mono 11 on a cream pill. The recall path: animated dashes (`stroke-dasharray 6 6`, offset animation 1 s linear), stroke `#FF6A13`, 2 px.
- Controls: zoom +/−, fit, and "Upstream / Downstream / Both" segmented control. Minimap bottom-right at 160 × 100.


> **Inlined design-system section — 9.12 DataTable**

##### 9.12 DataTable
- TanStack Table. Header row 36 px, bg `#ECEAE4`, text-2xs mono uppercase `#55574F`, sticky.
- Body rows 40 px, hairline dividers. Hover bg `#F4F3F0`. Selected row: 2 px lime left border.
- Numeric columns are right-aligned mono. Empty: EmptyState component inside the table body.
- Pagination: cursor "Load more" button (secondary, full width) + "Showing 25 of 25+" mono 11.


> **Inlined design-system section — 9.14 Cards and panels**

##### 9.14 Cards and panels
- Card: bg `#FBFAF7`, border hairline, radius 6, shadow-1, padding 20 (16 on mobile). Card header: title text-lg + optional readout on the right.
- Section header in the app: text-2xs mono uppercase label (e.g. `CUSTODY`) above a text-lg title.


> **Inlined design-system section — 9.19 EmptyState**

##### 9.19 EmptyState
- Centered, max-w 360. A 96 px herbarium sketch (line art), a text-lg title, a text-sm `#55574F` body, and one primary action. Copy is always actionable: "No lots yet. Record your first harvest."


> **Inlined design-system section — 9.20 Skeletons**

##### 9.20 Skeletons
- `#ECEAE4` blocks with a shimmer gradient moving 1.2 s linear (off under reduced motion). The shape matches the final layout exactly (no generic bars).

---


> **Inlined design-system section — 5. Motion**

#### 5. Motion system (v1.4)

> The inspirations share one habit: **motion explains state**. Igloo scrambles text as data arrives and glitches on transitions; Lando's surfaces react to the cursor; Oryzo stays quiet and lets transitions carry the drama; Bruno uses one click sound with pitch variation; Messenger guides with characters, not arrows. HerbProof uses the same rule. Every animation below either confirms an action, reveals data, or moves attention. None is decorative.

##### 5.1 Tokens
| Token | Value | Use |
|---|---|---|
| `--dur-1` | 120 ms | Hover colour, press, focus |
| `--dur-2` | 180 ms | Tooltips, rings, small fades, link wipes |
| `--dur-3` | 240 ms | Panels, sheets, tab indicator, page enter |
| `--dur-4` | 400 ms | Scramble, number roll, toasts, row → preview |
| `--dur-5` | 700 ms | Showcase reveals, resin dissolve, route wipe |
| `--dur-6` | 1200 ms | Loader exit, hero choreography |
| `--ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | Default enter ("snap") |
| `--ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | Moves, slides, cursor travel |
| `--ease-in` | `cubic-bezier(0.7, 0, 0.84, 0)` | Exits |
| spring | Motion `{ type: "spring", stiffness: 420, damping: 32 }` | Orb, achievement toast, magnetic return |

##### 5.2 Rules
1. **Enter fast, exit faster.** Exits use 60–70% of the enter duration.
2. **One choreography per view**: max 5 staggered groups, 30 ms apart (app) or 80 ms apart (showcase).
3. **Never animate layout in the app** (no height/width tweens on tables). Use opacity, transform, clip-path and filter.
4. **Interruptible**: a new hover or click kills the running tween (no queueing; same as `gsap.killTweensOf`).
5. **Reduced motion**: every catalogue entry names its fallback. Default fallback = instant state + ≤ 120 ms opacity.
6. **Libraries**: Motion (framer-motion) for `/app`; GSAP + ScrollTrigger + Lenis only on showcase routes.

##### 5.3 Micro-interaction catalogue
Use the ids in specs and prompts. "App" = `/app/**`; "Show" = showcase routes.

| Id | Name | Where | Behaviour (exact) | Reduced motion | From |
|---|---|---|---|---|---|
| MI-01 | **Scramble in** | Codes, readouts, HUD labels, page kicker | Characters resolve left → right over 400 ms from the charset `0-9A-Z-·`; each char flips 3–5 times; fixed width (`tnum`), so no reflow. Triggers on first view, on value change, and on hover for HUD labels (Show). | instant | Igloo |
| MI-02 | **Number roll** | Quantities, counts, readout strips | Tween from the old to the new value over 400 ms `--ease-out`, formatted every frame with the final decimals; the digit column is fixed width. | instant | Igloo |
| MI-03 | **Focus-in text** | Showcase claims, page titles (app: titles only) | Per-word: blur 8 px → 0, opacity 0 → 1, y 12 → 0, 600 ms (app 240 ms, no blur), stagger 40 ms per word. | 120 ms fade | Igloo / Trionn-style |
| MI-04 | **Link wipe** | Text links | A 1 px underline at 30%; on hover a 2 px lime bar wipes left → right under the text (clip-path, 180 ms); on leave it wipes out to the right. | colour only | Lando |
| MI-05 | **Magnetic CTA** | Accent buttons on showcase, the Copilot orb | Within 80 px of the pointer the button translates up to 6 px toward it, and the label 3 px (parallax); release returns with the spring. Not on touch. | off | Lando |
| MI-06 | **Arrow nudge** | Accent buttons with → | The arrow moves +4 px; on press the button scales to .98 (120 ms). | press only | — |
| MI-07 | **Press** | All buttons | Scale .98 over 120 ms, back 180 ms; primary darkens by one ramp step. | colour only | — |
| MI-08 | **Focus ring** | Every focusable | The 2 px lime ring + 2 px offset appears instantly (no fade; a11y). | same | — |
| MI-09 | **Row hover → preview** | Data tables with a preview rail | Row bg → `bg-canvas` (120 ms); a 2 px lime inset bar grows from the row centre (180 ms). Click/↑↓ selects: the preview rail cross-fades its content (opacity + 6 px y, 240 ms) while its frame stays still. | instant swap | Linear-like calm |
| MI-10 | **Specimen chip hover** | SpecimenChip | The resin swatch tilts 8° and its highlight slides 3 px (180 ms); the border darkens. A flagged chip's pulse continues. | border only | Igloo (objects) |
| MI-11 | **Status change glitch** | StatusBadge when the status changes live | 160 ms: 3 frames of horizontal slice offset (±2 px) + chromatic split (1 px lime/saffron), then the new label scrambles in. Only on *changes*, never on load. | colour swap | Igloo |
| MI-12 | **Mass-balance settle** | MassBalanceBar | Segments resize with transform-scale (not width) over 240 ms; when it becomes BALANCED, the pill flips (rotateX 90° → 0, 240 ms), a lime sheen sweeps across the bar once (500 ms), and a soft tick plays if sound is on. | instant + label | — |
| MI-13 | **Allocator remaining** | DispositionAllocator | The REMAINING value rolls (MI-02); at exactly 0.000 the value turns `ok-fg` and the Decide button un-dims with a 1 px lime ring pulse once. | instant | — |
| MI-14 | **Autosave readout** | Draft forms | `SAVING…` (mono, with a 3-dot typing cadence of 300 ms) → `SAVED · 10:42` scrambles in → fades to muted after 2 s. Errors flip to `NOT SAVED · RETRY` in `bad-fg`. | text swap | — |
| MI-15 | **Field confirm tick** | Inputs on valid blur (and Copilot fills) | A 12 px ✓ draws by stroke-dashoffset (220 ms) after the label. | appears | — |
| MI-16 | **Inline error** | Invalid fields | The border goes saffron; the field shakes x ±3 px ×2 (240 ms); the message slides down 4 px with a fade. | colour + text | — |
| MI-17 | **Tab indicator** | Tabs | The 2 px lime bar slides and resizes to the new tab (240 ms `--ease-in-out`); panel content fades/shifts 6 px. | instant | — |
| MI-18 | **Route transition (app)** | Navigating inside `/app` | The outgoing main content fades to 0 (120 ms); the incoming page header scrambles its kicker (MI-01), the title focuses in (MI-03, app variant), and sections fade up 8 px with a 30 ms stagger. The sidebar and top bar never animate. | 120 ms fade | Oryzo (quiet UI) |
| MI-19 | **Resin wipe (show)** | Landing ↔ sandbox ↔ auth | A resin-coloured panel (resin gradient + noise edge) wipes bottom → top over 700 ms `--ease-in-out`, holding for 80 ms at cover, then exits upward. | fade | Igloo frost |
| MI-20 | **Toast** | sonner | Enters from the right 16 px with a fade (400 ms `--ease-out`); its status bar grows from 0 to full height (240 ms); exit is 200 ms to the right. | fade | — |
| MI-21 | **Achievement** | Sandbox | A lime card springs in from below (scale .9 → 1, spring); a trophy icon stamps (scale 1.4 → 1, 300 ms); 6 resin specks burst 24 px; a "chime" plays (sound on). | fade | Bruno |
| MI-22 | **Investigation pulse** | Flag dots | The ring scales 1 → 2.2 and fades .5 → 0, 1.6 s loop, staggered per dot so a list doesn't throb in sync. | static ring | — |
| MI-23 | **Recall path draw** | Trace graph | Edges draw in sequence (dashoffset 100% → 0, 300 ms each, 120 ms apart) from the focus outward, and each node fades in with scale .9 → 1 just before its edge (40 ms per hop); when the path completes, impacted nodes flash a saffron ring once. | static dashed | Lando contours |
| MI-24 | **Ghost cursor** | Copilot actuator | Travel on an eased curve (280–600 ms by distance); a ring ripple on click (scale .6 → 1.4, 300 ms); a name tag that lags 60 ms behind (spring). | no travel, rings only | — |
| MI-25 | **Activation ring** | Orb when listening/running | A conic gradient rotates 2.4 s/turn; the glow breathes ±15% at 1.2 s. | static ring | Oryzo |
| MI-26 | **Skeleton → content** | Lists, detail | A shimmer 1.2 s linear while loading; on data, skeleton blocks fade 120 ms while content fades up 4 px (cross-fade, no jump; the same box sizes). | static blocks | — |
| MI-27 | **Command palette** | ⌘K | The overlay fades (120 ms); the panel scales .98 → 1 + y −8 → 0 (180 ms); the highlighted item has a lime 2 px left bar that slides between items (120 ms). | instant | — |
| MI-28 | **Readout leader line** | HUD tags (show), lot header | Line draws from the anchor dot to the tag (stroke-dashoffset, 300 ms), then the tag scrambles in (MI-01). | instant | Igloo |
| MI-29 | **Magnifier lens** | Hero | Follows the pointer with lerp .14; the rim scales 1.0 → 1.06 on fast moves (velocity-based) and settles. | static | Lando blobs → lens |
| MI-30 | **Click sound** | Showcase + sandbox (sound on), app optional (off by default) | One soft click sample; playbackRate 1.0 for open, 0.85 for close, ±3% random. | — | Bruno |
| MI-31 | **Dwell easter egg** | Landing scene 05; the Trace page in the sandbox (6 s idle on the root lot: a tiny root sketch grows from the node) | appears after 6 s of no input; any input hides it. | off | Oryzo |
| MI-32 | **Theme switch** | Theme toggle | A circular clip-path reveal of the new theme from the toggle's position (View Transitions API, 500 ms `--ease-in-out`); fallback cross-fade. | instant | — |
| MI-33 | **Verdict stamp** | After a RESERVED decision succeeds: sign-off (18), QA decision (20), recall (21) | Plays only after the server confirms, never on load. The signature line draws (MI-23, 300 ms), then the stamp (mono uppercase, 2 px border, status colours: SIGNED / RELEASED / REJECTED / RECALLED) lands: scale 1.3 → 1, rotate −4° → −2°, opacity 0 → 1, 300 ms `--ease-out`. Soft thud if sound is on. The stamp stays in the header of the decided record. | stamp appears, no movement | — |
| MI-34 | **Passport reveal** | Public passport (29) only | CSS only, once per load, no JS: the 64 px specimen rotates in (rotateY 20° → 0, 900 ms `--ease-out`), the cards fade up 8 px (80 ms stagger, max 5), the QR reveals with a diagonal clip-path sweep (500 ms), the verified badge draws its tick (MI-15). Content is in the HTML from the start, so it never delays the largest paint. | static | — |

##### 5.4 Sound map (opt-in; Tone.js on showcase, a single tiny WebAudio click in /app)
Ambient pad (landing); glass tick (scene change); resin crack (dissolve); click (MI-30); balanced tick (MI-12); chime (MI-21); Copilot "listening" up-chirp and "done" down-chirp (−30 dB). Never sound on errors.

##### 5.5 Performance guardrails
Animate only `transform`, `opacity`, `filter` (≤ 8 px blur on ≤ 12 elements at a time) and `clip-path`. Long lists use MI-09 on hover only (no enter stagger beyond the first 12 rows). Scramble uses fixed-width spans updated by a single rAF loop for all active instances.


**Extra contracts:**
- `LineageGraph`: `@xyflow/react` lazy-loaded (`next/dynamic`, `ssr:false`); layout with `@dagrejs/dagre` (rankdir LR, nodesep 24, ranksep 80); custom node and edge types; a `recallPath` prop (edge ids) animates as specified; `onNodeClick` opens a `Sheet` with the lot summary.
- `DataTable<T>`: TanStack Table v8 wrapper with columns config, sticky header, row click, selection, cursor "Load more".
- Motion utilities in `src/components/motion/`: `Scramble` (charset and timing as in §5, off under reduced motion), `NumberRoll`, `FadeUp` (8 px, `--dur-3`, stagger 30 ms, max 5).
- Herbarium sketches: create `public/sketches/{empty-root,empty-leaf,ashwagandha-plant}.svg` as original line art (stroke 1.25, `currentColor`). Keep each under 6 KB.

**Acceptance:** tests green; `/dev/ui` shows these in both themes.
**Commit:** `feat(web): eval table, timeline, lineage graph, data table, states, motion [DS §5, §9]`

---

### P54 · API client, query keys, i18n messages, formatters
**When:** 14 Dec · **Depends on:** P12, P50
1. `src/lib/api/client.ts`:
   - `apiQuery(name, input)` → GET `/api/q/:name` with query params, or POST for complex inputs;
   - `apiCommand(name, input, { idempotencyKey })` → POST `/api/cmd/:name`, headers `X-Org-Id` (from the org store), `Idempotency-Key` (uuidv7, created once per form mount and reused on retry);
   - parses `{ ok:false, error }` into `ApiError` with `code`, `field`;
   - 503/`fetch` failures while the API is cold → emit `apiCold` on a tiny event bus (the shell shows the waking state, P56).
2. `src/lib/api/queryKeys.ts` per module; `features/*/hooks.ts` wrap `useQuery`/`useMutation` with invalidations listed per command (e.g. `operation.merge` invalidates `lots.list`, `lots.get(inputs)`, `mywork`).
3. A command bus: `src/lib/commandBus.ts` emits `{ name, receipt }` after every successful command (the Follow-the-lot tour and Story mode listen to it).
4. `src/lib/format/{qty.ts,date.ts}`: `formatKg(gramsString)` → `120.000 kg`; `formatDate` → `14 Dec 2026`; `formatStamp` → `14 DEC 2026 · 10:42` (Asia/Kolkata); Western digits always.
5. Messages: create the key structure for every screen now (`shell.*`, `mywork.*`, `lots.*`, `ops.*`, `transfers.*`, `lab.*`, `qa.*`, `trace.*`, `catalog.*`, `records.*`, `settings.*`, `passport.*`, `copilot.*`, `status.*`, `errors.E_*`, `states.*`, `tour.*`, `story.*`). English complete. Hindi/Marathi complete for shell, My Work, lots, operations, transfers, Copilot, passport (SDD §16.5); others fall back to `en`. Hindi and Marathi strings must be written by you carefully (not machine gibberish). Mark each with `// reviewed: no` in a sidecar `messages/REVIEW.md` list so the user can check them.

**Commit:** `feat(web): api client, query keys, command bus, i18n catalogs, formatters [SDD §16]`

---

### P55 · App shell (light + dark), command palette, sandbox ribbon, tour host
**When:** 14 Dec · **Depends on:** P51–P54
**Build exactly this spec (the screen spec is inlined; also follow the dark-mode spec after it):**

> **Inlined screen spec — `docs/design/screens/00-app-shell.md`** (verification copy lives in the repo and on the canvas)

#### 00 · App shell — every `/app/**` route

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `MyWork.dc.html`. This file is the behaviour spec; use the canvas and this file for verification only. Both themes apply (light paper / dark night lab #14160F family; never pure black).

| Field | Value |
|---|---|
| Theme | light canvas + olive sidebar |
| Roles | All signed-in |
| Influences | Lando (dark olive band, two-zone nav) · Igloo (mono readouts in the top bar) |
| Data | `GET /api/q/me` → `{user, memberships:[{orgId, orgName, orgType, roles, isSandbox}]}` · `mywork.queue` counts · `notification.list?unread=1&count=1` |

##### 1. Layout
```
┌──────────┬──────────────────────────────────────────────────────────────┬──────────┐
│ SIDEBAR  │ TOP BAR 56px: breadcrumb · ⌘K search · lang · 🔔 · avatar               │ FULL VIEW│
│ 248px    ├──────────────────────────────────────────────────────────────┤ 400px    │
│ olive    │ [SANDBOX ribbon 28px, only if isSandbox]                      │ (docked, │
│          │                                                              │  toggled)│
│          │   page content (max 1440, padding 24)                        │ (⤢, 520) │
│          │        [ ◉  Ask HerbProof, or say what you did…  ⌘J ⤢ ]       │          │
└──────────┴──────────────────────────────────────────────────────────────┴──────────┘
```

##### 2. Sidebar (bg `#2D3126`, text `#F4F3F0`)
- Top 56 px: the **org switcher**. Shows the org name (text-sm 600, truncate) + org type in mono 11 `#B4B5AC` + `chevrons-up-down` 16. It opens a popover listing memberships (sandbox orgs get a `flask-conical` icon) + "Create organisation".
- Nav groups with mono 11 uppercase labels `#B4B5AC` at 24 px top margin. Lando two-zone naming:

| Group | Items (lucide icon) | Visible to |
|---|---|---|
| — | My Work (`inbox`) with count pill | all |
| **IN THE FIELD** | Lots (`boxes`), Operations (`git-merge`), Transfers (`truck`), Samples (`test-tube`), Sites (`map-pin`) | COLLECTOR, PROCESSOR, QA_MANAGER, ORG_ADMIN |
| **IN THE LAB** | Lab orders (`flask-conical`), Sign-off (`badge-check`) | LAB_TECH, LAB_SIGNATORY |
| **QUALITY** | QA reviews (`gavel`), Trace (`waypoints`), Specs (`ruler`), Catalog (`leaf`) | QA_MANAGER, ORG_ADMIN (Catalog + Specs) |
| **RECORDS** | Copilot log (`sparkles`), Audit (`scroll-text`, ORG_ADMIN only), Notifications (`bell`) | all |
| bottom | Settings (`settings`), Help (`life-buoy`) | all |

- Item: 36 px tall, padding 0 12, radius 6, icon 18 + label text-sm 500. Hover bg `rgba(244,243,240,.06)`. **Active**: bg `rgba(244,243,240,.10)` + a 3 px lime bar on the left edge (inset 6 px vertically) + text cream 100%. Inactive text is cream at 78%.
- Count pill: mono 11, bg `#D2FF00`, text ink, height 18, min-width 18, radius pill.
- Collapsed (64 px): icons only, tooltips on the right; the org switcher becomes a 32 px monogram square (Unbounded 600 14, bg lime, ink).
- Footer: a "SANDBOX · SYNTHETIC DATA" mono 11 chip (striped) when in a sandbox org + a collapse toggle (`panel-left`).

##### 3. Top bar (56 px, bg `#F4F3F0`, bottom hairline)
- Left: breadcrumb text-sm (`Lots / LOT-2026-000123 / Lab`), with the last item 500 `#111112` and earlier items `#55574F` links; separators `/` in `#B4B5AC`.
- Centre-right: a **search trigger** 280 px button styled as an input: `search` icon + "Search lots, orders…" + `⌘K` keycap. Opens the command palette (design system §9.17).
- Language switch: segmented `EN | हि | म` (mono 12, 28 px tall). It switches the `next-intl` locale (cookie `NEXT_LOCALE`).
- Notifications: ghost icon button `bell` with a 8 px saffron dot when unread > 0 → popover with the 5 latest + "View all".
- **Copilot**: there is no topbar button (v1.3). The Copilot is the **floating bar** at the bottom-centre of every screen (⌘J focuses it); see screen 30.
- Avatar: 32 px circle, initials (Geist 600 12), bg `#E0DDD4`. Menu: Profile, Switch role (sandbox only → `/sandbox`), Sign out.

##### 4. Sandbox ribbon
28 px, full content width, striped background (`.synthetic-stripes`), mono 11 `#55574F`: "SANDBOX · You are **Processor** at Aggregator & Processing Co. · Synthetic data" + right-aligned links "Switch role" · "Reset". Not dismissible.

##### 5. Page header pattern (every app page)
- **Kicker** (every page, v1.4): a 6 px lime-dark dot with a 3 px lime halo, then the label in square brackets, mono 11 uppercase `fg-muted`: `[ INVENTORY ]`. Lots = INVENTORY, Samples / Lab orders / Results / Sign-off = IN THE LAB, Transfers = MOVEMENT, Operations = PROCESSING, QA = QUALITY, Trace = QUALITY · RECALL, Settings = ORGANISATION. Lot detail keeps its material line instead.
- Then title 24/30 600 (-0.02em), then a description text-sm `fg-muted` (max 1 line).
- **Specimen thumbnail** (My Work, Lot detail, Trace, Passport only): a 64 px resin block, radius 10, left of the title: resin gradient, dark root strokes, a 2 px lime scanner line at 38%, a soft top-left highlight and a warm drop shadow. Flag dot (10 px saffron + pulse) at the top-right when the lot is flagged. MI-10 tilt on hover. 48 px on mobile.
- **Header readouts** (My Work, Trace): up to 3 inline mono readouts (label 10, value 15/500) at the right, before the actions. Real data only; hide a readout whose query doesn't exist.
- **Tick rule** (every page): 14 px under the header, a 1 px `border` line with 5 px ticks every 48 px and a 56 × 3 px lime segment at the left end.
- Right side: page actions (max 1 primary + 2 secondary; overflow into a `more-horizontal` menu).
- 24 px below the tick rule: content.
- **Copilot bar clearance:** the bar is centred on the *content area* (not the window), and every page ends with 112 px of bottom padding (mobile: bar + bottom nav + 16 px), so nothing can end up unreachable behind it. A page's own sticky action bar sits above the Copilot bar, never under it.
- **One card level:** never put a bordered card directly inside another bordered card.

##### 6. Keyboard
`⌘K` palette · `⌘J` Copilot · `g l` Lots · `g w` My Work · `g t` Trace · `?` shortcuts dialog · `[` collapse sidebar.

##### 7. Responsive
- < 1280: sidebar collapsed by default; Copilot overlays.
- < 768: sidebar becomes a left drawer (hamburger in the top bar); search collapses to an icon; Copilot is a full-screen sheet; a bottom nav (56 px) shows My Work, Lots, Copilot (centre orb), Notifications, More.

##### 8. Verification checklist
- [ ] Olive sidebar with lime active bar; nav groups filtered by roles exactly as the table.
- [ ] Org switcher popover; collapsed monogram.
- [ ] Top bar: breadcrumb, ⌘K trigger, EN/हि/म switch, bell dot, avatar menu; the floating Copilot bar at the bottom-centre (⌘J).
- [ ] Sandbox ribbon only for sandbox orgs.
- [ ] Mobile drawer + bottom nav with centre orb.

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Sidebar and top bar are **static** during route changes (MI-18). Active nav item: the 2 px lime left bar slides between items (180 ms `--ease-in-out`), icon tints with `--dur-1`.
- Sidebar collapse: width snaps (no tween), labels fade 120 ms; the logo mark rotates 90° once.
- Tenant switcher: menu MI-27 variant; on switch, the whole `<main>` resin-wipes (MI-19, 500 ms app variant) because every number changes.
- Notifications bell: new item → bell rotates ±12° twice (400 ms) and the count rolls (MI-02).
- Copilot floating bar: idle bar floats with a 1 px shadow breath (4 s); focus expands width 420 → 560 px (240 ms) with the activation ring (MI-25).
- Theme toggle: MI-32.


> **Inlined screen spec — `docs/design/screens/00-app-shell-themes.md`** (verification copy lives in the repo and on the canvas)

#### 00b · App shell in dark mode + Follow-the-lot tour

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `MyWorkDark.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-MyWorkDark). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | dark (night lab) |
| Roles | all |
| Tech | `data-theme` on `<html>`; tour state in profile |

##### Dark mode
Same layout as 00; tokens only: canvas #14160F, cards #1C1F16, borders #383D2E, text #EDEBE3, muted #B3B5A6, sidebar #0F110B. Status badges use their dark token values. No pure black anywhere.

##### Follow-the-lot tour
Sandbox users get a 9-step tour mirroring Story mode (Asha → Sunil ×3 → Meera → Ravi → Dr Iyer → Meera → Farah). Each step: TourCoachMark anchored to the real control (lime ring, dimmed rest), Kalam hint, Next disabled until the real command succeeds (listen on the command bus). Progress persists; Skip tour; restart in Settings and Help.

##### Verification checklist
- [ ] Dark tokens only, no #000
- [ ] Tour steps listen for real commands
- [ ] Persisted progress + restart

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Theme switch is MI-32 (circular reveal from the toggle). Tokens swap in one frame inside the transition; no per-component colour tweens.
- Under reduced motion: instant swap.


> **Inlined design-system section — 9.21 Walkthrough components**

##### 9.21 Walkthrough components
- **StoryBubble** (Messenger): avatar disc 32px with the character initial, name in mono 11, bubble `bg-card` + `border`, radius 10 10 10 2, 14px text, max 320px, a task line with a lime check when done. Appears above a planet station or anchored to an app element.
- **TourCoachMark** (in-app): 320px card anchored by a 1px `hud` leader line to a highlighted element (2px `lime` ring + dimmed rest at `overlay`). Header "STEP 3 / 9 · FOLLOW THE LOT" mono 11, title 14/600, Kalam hint line, buttons Back / Next (Next disabled until the real action fires), "Skip tour".
- **HudFrame** (Igloo): wraps any scene or hero. 16px corner brackets 1.5px `hud`, crosshair 12px, top-left scene index, top-right coordinates, bottom-left object name, bottom-right scale bar (`0 ─── 10 cm`).
- **AchievementsBoard** (Bruno): 4×2 grid of 120px tiles, locked = dashed `border` + `fg-faint` glyph, unlocked = `lime` fill with ink glyph and name.


**Implementation notes:**
- `src/app/app/layout.tsx` (client boundary inside an RSC layout): Sidebar, Topbar, sandbox ribbon, `<main>`, the Copilot dock slot (an empty panel until P77), `<TourHost/>` (renders TourCoachMark from `tour.*` state; P85 fills the steps).
- Sidebar items are filtered by roles from `me`; the active item uses `aria-current="page"`.
- Org switcher: popover listing memberships; switching sets the org store and invalidates all queries.
- Topbar: breadcrumbs from a `useBreadcrumbs()` registry per route; ⌘K palette (cmdk) with groups Lots / Orders / Reviews / Actions / Navigate (actions come from the client manifest filtered by role); EN | हि | म segmented switch; bell with an unread dot; Copilot button (⌘J); avatar menu (Profile, Theme: Light/Dark/System, Switch role (sandbox), Sign out).
- Keyboard shortcuts exactly as the spec (`g l`, `g w`, `g t`, `?`, `[`).
- Mobile: left drawer + bottom nav with the centre Copilot orb.

**Verification only:** canvas artboards `MyWork` (light) and `MyWorkDark` (dark).
**Acceptance:** keyboard-only navigation works; both themes match; Playwright smoke `shell.spec.ts` (load `/app`, toggle theme, open ⌘K, ⌘J).
**Commit:** `feat(web): app shell, palette, sandbox ribbon, theme + tour host [screens 00, 00b]`

---

### P56 · System states, cold start, error boundaries
**When:** 14 Dec · **Depends on:** P55

> **Inlined screen spec — `docs/design/screens/31-system-states.md`** (verification copy lives in the repo and on the canvas)

#### 31 · System states + 404 tray

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `SystemStates.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-SystemStates). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | all |
| Tech | 404 tray: R3F + @react-three/rapier |

##### App states
Empty (herbarium sketch + one action), Loading skeleton (shape-matched), Error (code + copy), 403, Cold start ("Waking the server. Free tier, about a minute. Worth it." + timer + bar), in-app 404.

##### Public 404 (Bruno)
Physics tray: extruded "404" letters and 4 resin blocks fall onto a tray; drag/throw; knocking all letters off unlocks "Gravity checks out". Copy: "This specimen wandered off." + two buttons. Reduced motion: static arrangement.

##### Verification checklist
- [ ] Six app states
- [ ] Public 404 tray + achievement
- [ ] Cold-start copy verbatim

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Loading: MI-26 skeletons. Empty states: the illustration draws its strokes (600 ms) then the copy focuses in.
- Error: the error code glitches once (MI-11) then holds. Offline banner slides down 240 ms; reconnect = lime flash and slide up.
- 404: Bruno physics tray (see 02-sandbox).

- `src/components/states/{EmptyState,ErrorState,ForbiddenState,NotFoundState,ColdStart}.tsx`; `app/app/error.tsx`, `app/app/not-found.tsx`, `global-error.tsx`.
- ColdStart: on `apiCold`, show a top banner in the shell **and** the full-card variant on the first data view. It shows a mono timer `WAKING SERVER · 00:23`, retries `/api/ready` every 3 s with jitter, and auto-dismisses on 200.
- The public 404 physics tray is built in P92; until then `not-found.tsx` at the root uses NotFoundState.

**Commit:** `feat(web): system states, cold-start handling, error boundaries [screen 31]`

---

### P56b · Motion kit: the micro-interaction catalogue (MI-01 … MI-32)
**When:** 14 Dec · **Depends on:** P53, P55

> **Inlined design-system section — 5. Motion**

#### 5. Motion system (v1.4)

> The inspirations share one habit: **motion explains state**. Igloo scrambles text as data arrives and glitches on transitions; Lando's surfaces react to the cursor; Oryzo stays quiet and lets transitions carry the drama; Bruno uses one click sound with pitch variation; Messenger guides with characters, not arrows. HerbProof uses the same rule. Every animation below either confirms an action, reveals data, or moves attention. None is decorative.

##### 5.1 Tokens
| Token | Value | Use |
|---|---|---|
| `--dur-1` | 120 ms | Hover colour, press, focus |
| `--dur-2` | 180 ms | Tooltips, rings, small fades, link wipes |
| `--dur-3` | 240 ms | Panels, sheets, tab indicator, page enter |
| `--dur-4` | 400 ms | Scramble, number roll, toasts, row → preview |
| `--dur-5` | 700 ms | Showcase reveals, resin dissolve, route wipe |
| `--dur-6` | 1200 ms | Loader exit, hero choreography |
| `--ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | Default enter ("snap") |
| `--ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | Moves, slides, cursor travel |
| `--ease-in` | `cubic-bezier(0.7, 0, 0.84, 0)` | Exits |
| spring | Motion `{ type: "spring", stiffness: 420, damping: 32 }` | Orb, achievement toast, magnetic return |

##### 5.2 Rules
1. **Enter fast, exit faster.** Exits use 60–70% of the enter duration.
2. **One choreography per view**: max 5 staggered groups, 30 ms apart (app) or 80 ms apart (showcase).
3. **Never animate layout in the app** (no height/width tweens on tables). Use opacity, transform, clip-path and filter.
4. **Interruptible**: a new hover or click kills the running tween (no queueing; same as `gsap.killTweensOf`).
5. **Reduced motion**: every catalogue entry names its fallback. Default fallback = instant state + ≤ 120 ms opacity.
6. **Libraries**: Motion (framer-motion) for `/app`; GSAP + ScrollTrigger + Lenis only on showcase routes.

##### 5.3 Micro-interaction catalogue
Use the ids in specs and prompts. "App" = `/app/**`; "Show" = showcase routes.

| Id | Name | Where | Behaviour (exact) | Reduced motion | From |
|---|---|---|---|---|---|
| MI-01 | **Scramble in** | Codes, readouts, HUD labels, page kicker | Characters resolve left → right over 400 ms from the charset `0-9A-Z-·`; each char flips 3–5 times; fixed width (`tnum`), so no reflow. Triggers on first view, on value change, and on hover for HUD labels (Show). | instant | Igloo |
| MI-02 | **Number roll** | Quantities, counts, readout strips | Tween from the old to the new value over 400 ms `--ease-out`, formatted every frame with the final decimals; the digit column is fixed width. | instant | Igloo |
| MI-03 | **Focus-in text** | Showcase claims, page titles (app: titles only) | Per-word: blur 8 px → 0, opacity 0 → 1, y 12 → 0, 600 ms (app 240 ms, no blur), stagger 40 ms per word. | 120 ms fade | Igloo / Trionn-style |
| MI-04 | **Link wipe** | Text links | A 1 px underline at 30%; on hover a 2 px lime bar wipes left → right under the text (clip-path, 180 ms); on leave it wipes out to the right. | colour only | Lando |
| MI-05 | **Magnetic CTA** | Accent buttons on showcase, the Copilot orb | Within 80 px of the pointer the button translates up to 6 px toward it, and the label 3 px (parallax); release returns with the spring. Not on touch. | off | Lando |
| MI-06 | **Arrow nudge** | Accent buttons with → | The arrow moves +4 px; on press the button scales to .98 (120 ms). | press only | — |
| MI-07 | **Press** | All buttons | Scale .98 over 120 ms, back 180 ms; primary darkens by one ramp step. | colour only | — |
| MI-08 | **Focus ring** | Every focusable | The 2 px lime ring + 2 px offset appears instantly (no fade; a11y). | same | — |
| MI-09 | **Row hover → preview** | Data tables with a preview rail | Row bg → `bg-canvas` (120 ms); a 2 px lime inset bar grows from the row centre (180 ms). Click/↑↓ selects: the preview rail cross-fades its content (opacity + 6 px y, 240 ms) while its frame stays still. | instant swap | Linear-like calm |
| MI-10 | **Specimen chip hover** | SpecimenChip | The resin swatch tilts 8° and its highlight slides 3 px (180 ms); the border darkens. A flagged chip's pulse continues. | border only | Igloo (objects) |
| MI-11 | **Status change glitch** | StatusBadge when the status changes live | 160 ms: 3 frames of horizontal slice offset (±2 px) + chromatic split (1 px lime/saffron), then the new label scrambles in. Only on *changes*, never on load. | colour swap | Igloo |
| MI-12 | **Mass-balance settle** | MassBalanceBar | Segments resize with transform-scale (not width) over 240 ms; when it becomes BALANCED, the pill flips (rotateX 90° → 0, 240 ms), a lime sheen sweeps across the bar once (500 ms), and a soft tick plays if sound is on. | instant + label | — |
| MI-13 | **Allocator remaining** | DispositionAllocator | The REMAINING value rolls (MI-02); at exactly 0.000 the value turns `ok-fg` and the Decide button un-dims with a 1 px lime ring pulse once. | instant | — |
| MI-14 | **Autosave readout** | Draft forms | `SAVING…` (mono, with a 3-dot typing cadence of 300 ms) → `SAVED · 10:42` scrambles in → fades to muted after 2 s. Errors flip to `NOT SAVED · RETRY` in `bad-fg`. | text swap | — |
| MI-15 | **Field confirm tick** | Inputs on valid blur (and Copilot fills) | A 12 px ✓ draws by stroke-dashoffset (220 ms) after the label. | appears | — |
| MI-16 | **Inline error** | Invalid fields | The border goes saffron; the field shakes x ±3 px ×2 (240 ms); the message slides down 4 px with a fade. | colour + text | — |
| MI-17 | **Tab indicator** | Tabs | The 2 px lime bar slides and resizes to the new tab (240 ms `--ease-in-out`); panel content fades/shifts 6 px. | instant | — |
| MI-18 | **Route transition (app)** | Navigating inside `/app` | The outgoing main content fades to 0 (120 ms); the incoming page header scrambles its kicker (MI-01), the title focuses in (MI-03, app variant), and sections fade up 8 px with a 30 ms stagger. The sidebar and top bar never animate. | 120 ms fade | Oryzo (quiet UI) |
| MI-19 | **Resin wipe (show)** | Landing ↔ sandbox ↔ auth | A resin-coloured panel (resin gradient + noise edge) wipes bottom → top over 700 ms `--ease-in-out`, holding for 80 ms at cover, then exits upward. | fade | Igloo frost |
| MI-20 | **Toast** | sonner | Enters from the right 16 px with a fade (400 ms `--ease-out`); its status bar grows from 0 to full height (240 ms); exit is 200 ms to the right. | fade | — |
| MI-21 | **Achievement** | Sandbox | A lime card springs in from below (scale .9 → 1, spring); a trophy icon stamps (scale 1.4 → 1, 300 ms); 6 resin specks burst 24 px; a "chime" plays (sound on). | fade | Bruno |
| MI-22 | **Investigation pulse** | Flag dots | The ring scales 1 → 2.2 and fades .5 → 0, 1.6 s loop, staggered per dot so a list doesn't throb in sync. | static ring | — |
| MI-23 | **Recall path draw** | Trace graph | Edges draw in sequence (dashoffset 100% → 0, 300 ms each, 120 ms apart) from the focus outward, and each node fades in with scale .9 → 1 just before its edge (40 ms per hop); when the path completes, impacted nodes flash a saffron ring once. | static dashed | Lando contours |
| MI-24 | **Ghost cursor** | Copilot actuator | Travel on an eased curve (280–600 ms by distance); a ring ripple on click (scale .6 → 1.4, 300 ms); a name tag that lags 60 ms behind (spring). | no travel, rings only | — |
| MI-25 | **Activation ring** | Orb when listening/running | A conic gradient rotates 2.4 s/turn; the glow breathes ±15% at 1.2 s. | static ring | Oryzo |
| MI-26 | **Skeleton → content** | Lists, detail | A shimmer 1.2 s linear while loading; on data, skeleton blocks fade 120 ms while content fades up 4 px (cross-fade, no jump; the same box sizes). | static blocks | — |
| MI-27 | **Command palette** | ⌘K | The overlay fades (120 ms); the panel scales .98 → 1 + y −8 → 0 (180 ms); the highlighted item has a lime 2 px left bar that slides between items (120 ms). | instant | — |
| MI-28 | **Readout leader line** | HUD tags (show), lot header | Line draws from the anchor dot to the tag (stroke-dashoffset, 300 ms), then the tag scrambles in (MI-01). | instant | Igloo |
| MI-29 | **Magnifier lens** | Hero | Follows the pointer with lerp .14; the rim scales 1.0 → 1.06 on fast moves (velocity-based) and settles. | static | Lando blobs → lens |
| MI-30 | **Click sound** | Showcase + sandbox (sound on), app optional (off by default) | One soft click sample; playbackRate 1.0 for open, 0.85 for close, ±3% random. | — | Bruno |
| MI-31 | **Dwell easter egg** | Landing scene 05; the Trace page in the sandbox (6 s idle on the root lot: a tiny root sketch grows from the node) | appears after 6 s of no input; any input hides it. | off | Oryzo |
| MI-32 | **Theme switch** | Theme toggle | A circular clip-path reveal of the new theme from the toggle's position (View Transitions API, 500 ms `--ease-in-out`); fallback cross-fade. | instant | — |
| MI-33 | **Verdict stamp** | After a RESERVED decision succeeds: sign-off (18), QA decision (20), recall (21) | Plays only after the server confirms, never on load. The signature line draws (MI-23, 300 ms), then the stamp (mono uppercase, 2 px border, status colours: SIGNED / RELEASED / REJECTED / RECALLED) lands: scale 1.3 → 1, rotate −4° → −2°, opacity 0 → 1, 300 ms `--ease-out`. Soft thud if sound is on. The stamp stays in the header of the decided record. | stamp appears, no movement | — |
| MI-34 | **Passport reveal** | Public passport (29) only | CSS only, once per load, no JS: the 64 px specimen rotates in (rotateY 20° → 0, 900 ms `--ease-out`), the cards fade up 8 px (80 ms stagger, max 5), the QR reveals with a diagonal clip-path sweep (500 ms), the verified badge draws its tick (MI-15). Content is in the HTML from the start, so it never delays the largest paint. | static | — |

##### 5.4 Sound map (opt-in; Tone.js on showcase, a single tiny WebAudio click in /app)
Ambient pad (landing); glass tick (scene change); resin crack (dissolve); click (MI-30); balanced tick (MI-12); chime (MI-21); Copilot "listening" up-chirp and "done" down-chirp (−30 dB). Never sound on errors.

##### 5.5 Performance guardrails
Animate only `transform`, `opacity`, `filter` (≤ 8 px blur on ≤ 12 elements at a time) and `clip-path`. Long lists use MI-09 on hover only (no enter stagger beyond the first 12 rows). Scramble uses fixed-width spans updated by a single rAF loop for all active instances.


Build every catalogue entry as a reusable primitive in `apps/web/src/components/motion/`, so screen prompts only reference ids:
- `useReducedMotion()` gate in one place (`motion/config.ts`); every primitive reads it and applies the catalogue's fallback column exactly.
- `Scramble` (MI-01): one shared rAF scheduler for all instances; fixed-width `tnum` spans; props `text`, `trigger: "view" | "change" | "hover"`, `durationMs=400`.
- `NumberRoll` (MI-02), `FocusIn` (MI-03, `variant: "show" | "app"`), `LinkWipe` (MI-04), `Magnetic` (MI-05, pointer-fine only), `ArrowNudge` (MI-06), button press + focus ring in the Button primitive (MI-07/08).
- `RowHoverBar` + `PreviewCrossfade` (MI-09), `GlitchSwap` (MI-11, used by StatusBadge only on value change), `SettleSheen` (MI-12), `SaveReadout` (MI-14), `DrawTick` (MI-15), `ShakeOnError` (MI-16), `TabIndicator` (MI-17).
- `RouteTransition` in `app/app/template.tsx` (MI-18): main content only; sidebar/top bar never animate. `ResinWipe` (MI-19) for showcase ↔ auth ↔ app boundaries.
- Toast styling (MI-20), `AchievementToast` (MI-21), `Pulse` (MI-22, random phase per instance), `PathDraw` (MI-23), `ActivationRing` (MI-25), `SkeletonSwap` (MI-26), palette highlight bar (MI-27), `LeaderLine` (MI-28), `ThemeReveal` via View Transitions API (MI-32).
- `sound.ts`: one lazily created AudioContext; `click(open|close)` with playbackRate 1.0 / 0.85 ±3% (MI-30). Sound is OFF by default in `/app`, opt-in on showcase.
- Add a `/dev/motion` page listing every MI id with a live demo and a "reduced motion" toggle.

**Acceptance:** `/dev/motion` shows all 32 entries in both themes; with OS reduced-motion on, none of them moves except ≤120 ms fades; Playwright test toggles `reducedMotion: "reduce"` and asserts no running `transform` animations on `/app/lots`; Lighthouse performance on `/app/lots` does not drop by more than 3 points versus before this prompt.
**Commit:** `feat(web): motion kit, micro-interaction catalogue MI-01..32 [DS §5]`

**Rule for every later screen prompt:** implement the screen spec's "Motion (v1.4)" section using these primitives only; do not hand-roll new animations. If a screen needs one that isn't in the catalogue, stop and ask.
