# HerbProof Specimen

HerbProof's design system: lot-level proof for Ayurvedic raw materials, styled as a lab instrument. One material (amber resin), one accent (chlorophyll lime), one alarm (saffron), readouts in mono, and drama only on the seven showcase moments.

> v1.0 · 4 Dec 2026 · Mixed from Igloo Inc, Oryzo and Lando Norris (majority) with Messenger by abeto and Bruno Simon's portfolio (minority). The inspiration study lives in the repo at `docs/design/inspiration-study.md`.

## How to use this system (agents and Claude Code)
- **Tokens:** `tokens.json` is the source. In the app, the same values ship as `apps/web/src/styles/tokens.css` (Tailwind v4 `@theme`), written verbatim by promptbook prompt P50. Token names here equal the CSS custom property names there (`--lime`, `--bg-card`, `--radius-md`, `--dur-3`, `--ease-out`).
- **Themes:** `light` = the workspace (`/app/**`, `data-theme="light"`); `dark` = showcase surfaces (`/`, `/sandbox`, auth, `/404`, the passport header band).
- **Components:** each card under Components has a live preview and guidelines. Build the React version in `apps/web/src/components/{ui,domain}` to match the preview pixel for pixel.
- **Screens:** the screen designs live in the separate Claude Design canvas "HerbProof Screens". Use both for verification only: every promptbook prompt already carries the exact values.
- **Rule:** no colour, font, radius, shadow, duration or easing may appear in code unless it is a token here.

## Fonts (all Google Fonts, OFL)
| Family key | Face | Weights | Where |
|---|---|---|---|
| `display` | Unbounded | 600, 800 | Showcase display only |
| `sans` | Geist | 400, 500, 600 | ~90% of all text |
| `mono` | Geist Mono | 400, 500 | Codes, quantities, labels, timestamps |
| `serif` | Instrument Serif (italic) | 400 | Showcase transitions only, never in `/app` |
| `hand` | Kalam | 400 | Handwritten annotations on showcase specimens and tour hints (Latin + Devanagari) |
| Devanagari pairs | Noto Sans Devanagari (400/500/800), Noto Serif Devanagari (400) | | Hindi and Marathi |

Load with `next/font/google`, `display: swap`.

## 1. Principles
1. **One material: resin.** Lots are specimens preserved in amber resin. The material appears in 3D (landing, sandbox, 404) and as a 2D gradient swatch in the app.
2. **Instrument, not dashboard (Igloo).** Data is shown as readouts: mono labels, units, leader lines, tabular numerals. No decorative charts.
3. **One object per moment.** Each landing scroll stop or showcase screen has one hero object and makes one claim.
4. **Loud edges, quiet core.** Drama goes in seven places only (§7). Workspace screens stay calm and fast.
5. **Truth has a colour.** Lime means verified or conforming. Saffron means failed, recalled or under investigation. Resin amber means pending, missing or inconclusive. Stone means draft or neutral. Colour is never the only signal: an icon and text always go with it.
6. **Bilingual by design.** Every text style has a Devanagari pair with a matching optical size. Layouts allow strings to grow 30% (Hindi/Marathi run longer).

---

## 2. Colour

### 2.1 Core palette (5 brand + 1 material)
| Token | Hex | Name | Source | Use |
|---|---|---|---|---|
| `--hp-ink` | `#111112` | Ink | Lando near-black | Dark canvas, primary text on light |
| `--hp-olive` | `#2D3126` | Field olive | Lando dark olive | Sidebar, dark panels, passport band |
| `--hp-stone` | `#7F8177` | Stone | Lando stone | Muted UI on dark, disabled |
| `--hp-cream` | `#F4F3F0` | Specimen cream | Igloo theme / Lando off-white | Light canvas, text on dark |
| `--hp-lime` | `#D2FF00` | Chlorophyll | Lando helmet lime | Brand accent, focus, "verified" |
| `--hp-saffron` | `#FF6A13` | Saffron | Oryzo orange | Recall, investigation, non-conforming |
| `--hp-resin` | `#E8A33D` | Resin amber | Material | Pending/inconclusive, specimen glow |

### 2.2 Neutral ramps
| Step | Cream ramp (light UI) | Ink ramp (dark UI) |
|---|---|---|
| 0 | `#FBFAF7` (card) | `#0B0B0C` (deepest) |
| 50 | `#F4F3F0` (canvas) | `#111112` (canvas) |
| 100 | `#ECEAE4` (subtle fill) | `#1A1B1A` (card) |
| 200 | `#E0DDD4` (hover fill) | `#242622` (raised) |
| 300 | `#CFCBBF` (hairline) | `#34372F` (hairline) |
| 400 | `#B4B5AC` | `#4A4D44` |
| 600 | `#55574F` (secondary text) | `#B4B5AC` (secondary text) |
| 900 | `#111112` (primary text) | `#F4F3F0` (primary text) |

### 2.3 Semantic status colours (meet WCAG AA at the sizes used)
| Status | Light: text / bg / border | Dark: text / bg / border | Icon (lucide) |
|---|---|---|---|
| `conforming`, `verified`, `active`, `pass` | `#3F5C00` / `#EEFFB0` / `#B8E000` | `#D2FF00` / `rgba(210,255,0,.12)` / `rgba(210,255,0,.35)` | `check-circle-2` |
| `nonConforming`, `fail`, `rejected`, `recalled` | `#A33700` / `#FFE6D6` / `#FF9A5C` | `#FF8A47` / `rgba(255,106,19,.14)` / `rgba(255,106,19,.45)` | `x-octagon` |
| `investigation` | `#A33700` / `#FFF1E8` / dashed `#FF6A13` | `#FF8A47` / `rgba(255,106,19,.08)` / dashed `#FF6A13` | `radar` (pulsing dot) |
| `missing`, `inconclusive`, `pending`, `inTransit`, `quarantined` | `#7A4E00` / `#FCEFD6` / `#E8A33D` | `#F0BE6A` / `rgba(232,163,61,.14)` / `rgba(232,163,61,.4)` | `hourglass` / `help-circle` / `truck` / `lock` |
| `draft`, `notTested`, `neutral`, `depleted` | `#55574F` / `#ECEAE4` / `#CFCBBF` | `#B4B5AC` / `#242622` / `#34372F` | `circle-dashed` |
| `reported` (REPORT_ONLY) | `#2D3126` / `#E0DDD4` / `#B4B5AC` | `#F4F3F0` / `#242622` / `#4A4D44` | `file-text` |
| `synthetic` (demo badge) | `#55574F` on diagonal stripes `#ECEAE4/#E0DDD4` | `#B4B5AC` on stripes `#1A1B1A/#242622` | `flask-conical` |

### 2.4 Evidence badges (fixed, used everywhere a value is shown)
| Badge | Meaning | Style |
|---|---|---|
| `Declared` | Typed by the supplying org | Stone outline, `pencil-line` icon |
| `Lab-signed` | From a SIGNED result set | Lime fill (light: `#EEFFB0` bg / `#3F5C00` text), `badge-check` icon |
| `QA-decided` | From a DECIDED QA review | Ink fill / cream text, `gavel` icon |
| `Synthetic` | Sandbox data | Striped (see above), `flask-conical` icon |

### 2.5 Special-purpose
- **Resin gradient** (specimen chip, loader bar track): `linear-gradient(135deg, #F6D08A 0%, #E8A33D 45%, #B9741C 100%)`, plus an inner highlight `radial-gradient(60% 50% at 30% 25%, rgba(255,255,255,.55), transparent 70%)`.
- **Activation ring** (Copilot listening, Oryzo rainbow-border trope, on-brand): `conic-gradient(from var(--angle), #D2FF00, #E8A33D, #FF6A13, #D2FF00)`, rotating 360° every 2.4 s (linear), 2 px ring with a 12 px blur glow at 40% opacity.
- **Contour lines** (trace page background, landing hero): stroke `rgba(17,17,18,.07)` on light and `rgba(244,243,240,.06)` on dark, 1 px, spaced 18 px.
- **Focus ring**: 2 px solid `#D2FF00` + 2 px offset `#111112` (light) / `#111112` offset on dark too. It is always visible on `:focus-visible`.
- **Selection**: `::selection { background:#D2FF00; color:#111112 }`.

### 2.6 Themes: both modes everywhere (v1.1)
- **Two modes, one toggle**, on showcase *and* workspace: `data-theme="light"` (paper) and `data-theme="dark"` (night lab). The default follows `prefers-color-scheme`; the user's choice is saved in localStorage `hp.theme`; the toggle sits in the showcase top bar and the app avatar menu.
- **Light (paper)**: showcase canvas `paper` #F1EFE8, app canvas `bg-canvas` #F4F3F0, sidebar `sidebar-bg` olive.
- **Dark (night lab)**: warm olive-black `#14160F` family. **Never #000 or #111112 as a page fill**: `ink` is a text and button colour, not a background. Dark surfaces always carry film grain (noise at 3.5%) and, on showcase, the contour overlay, so they read as a material, not a void.
- Showcase surfaces always layer: paper → 24px grid (`divider` at 50%) → contour lines (`contour`) → grain. A flat single-colour full-bleed section is a bug.

### 2.7 Signature devices (what each reference contributes, so it is visible on every showcase screen)
| Device | From | Rule |
|---|---|---|
| **Instrument viewport** | Igloo | Every 3D scene sits in a `frost` viewport framed by 16px `hud` corner brackets, a centre crosshair, a coordinate readout (`N 20.00° · E 73.79°`), a scene index (`SCENE 02 / 07`) and a stats panel bound to the object. Readouts scramble in. |
| **Scene glass + dissolve** | Igloo | Scene → scene is a resin dissolve with chromatic aberration ≤ 0.004; the object is lit in a pale studio, never on black. |
| **Type the object cuts through** | Lando | Hero and section titles are set huge (Unbounded 800) and the specimen overlaps them (z-order: back letters → object → front letters). |
| **Handwriting over the specimen** | Lando | Kalam annotations (`hand-lg`, `hand-ink`) with hand-drawn arrows, bilingual: "अश्वगंधा · root, 3rd year". |
| **Lime marquee** | Lando | One lime band with ink text per page max. |
| **Product-page parody** | Oryzo | Straight-faced "Tech specs" grid, a compare table (HerbProof / spreadsheet / blockchain), footnote superscripts linking to real sources, "One more thing" keynote beat for the Copilot. |
| **Story mode walkthrough** | Messenger | The sandbox can be *walked*: a courier carries the lot between stations; characters speak in StoryBubbles; each stop gives one real task. |
| **Free roam + achievements** | Bruno | Signposts on the planet, an achievements board (8), hidden details (pollen, `#debug`, 404 tray). |
| **Follow the lot tour** | Messenger + Bruno | Inside `/app`, TourCoachMarks walk a sandbox user through the real actions screen by screen; progress persists. |

## 3. Typography

### 3.1 Families (all OFL / free; loaded with `next/font/google`, `display: swap`)
| Role | Latin | Devanagari pair | Weights | Where |
|---|---|---|---|---|
| **Display** | **Unbounded** | Noto Sans Devanagari 800 | 600, 800 | Landing hero, section claims, big stat numerals, passport lot code |
| **UI (≈90%)** | **Geist** | Noto Sans Devanagari | 400, 500, 600 | Everything in the app |
| **Mono / readout** | **Geist Mono** | Noto Sans Devanagari (no mono exists; use 500 at −1 px size) | 400, 500 | Codes, quantities, labels, timestamps, leader-line readouts |
| **Editorial** | **Instrument Serif** (italic) | Noto Serif Devanagari 400 | 400 | Section transitions, pull quotes, the "Paper" title. **Never in the app.** |

CSS stacks:
- `--font-display: "Unbounded", "Noto Sans Devanagari", system-ui, sans-serif;`
- `--font-ui: "Geist", "Noto Sans Devanagari", system-ui, sans-serif;`
- `--font-mono: "Geist Mono", "Noto Sans Devanagari", ui-monospace, monospace;`
- `--font-serif: "Instrument Serif", "Noto Serif Devanagari", Georgia, serif;`
- `font-feature-settings: "tnum" 1, "zero" 1` on every number in mono, `"ss01"` off.

### 3.2 App type scale (Geist)
| Token | Size / line-height / weight / tracking | Use |
|---|---|---|
| `text-2xs` | 11 / 16 / 500 / 0.08em UPPERCASE (mono) | Readout labels, table headers |
| `text-xs` | 12 / 16 / 400 | Meta, helper text |
| `text-sm` | 13 / 20 / 400 | Table cells, dense forms |
| `text-base` | 14 / 22 / 400 | Default body |
| `text-md` | 16 / 24 / 500 | Card titles, inputs on mobile |
| `text-lg` | 18 / 26 / 600 / −0.01em | Section headings |
| `text-xl` | 22 / 28 / 600 / −0.015em | Page titles |
| `text-2xl` | 28 / 34 / 600 / −0.02em | Lot code in lot header (mono variant 28/34/500) |
| `text-num-lg` | 36 / 40 / 500 mono tnum | Big quantities (MassBalance totals) |

### 3.3 Showcase scale
| Token | Value | Use |
|---|---|---|
| `display-xxl` | Unbounded 800, `clamp(72px, 14vw, 220px)` / 0.86 / −0.04em, UPPERCASE | Landing hero "HERB / PROOF" |
| `display-xl` | Unbounded 800, `clamp(44px, 7vw, 112px)` / 0.92 / −0.03em | Scroll-stop claims |
| `display-lg` | Unbounded 600, `clamp(32px, 4.4vw, 64px)` / 1.0 / −0.02em | Section titles, passport lot code |
| `stat` | Unbounded 800, `clamp(40px, 6vw, 88px)` / 1 / −0.02em + mono caption | Ticker stats |
| `serif-xl` | Instrument Serif italic, `clamp(36px, 5vw, 80px)` / 1.05 | Transition interstitials |
| `lead` | Geist 400, `clamp(17px, 1.4vw, 21px)` / 1.5 | Paragraphs on the landing page |
| `readout` | Geist Mono 500, 11 px / 14 px / 0.08em UPPERCASE | Leader-line labels in 3D and DOM |

### 3.4 Devanagari rules
- Devanagari text uses `line-height` +0.2 relative to Latin (e.g. 22 → 26 px for the base size) to fit matras. Apply this with `:lang(hi), :lang(mr) { line-height: calc(var(--lh) + 0.2em) }` via utility `.lang-deva`.
- Never uppercase Devanagari. Uppercase utilities must be scoped `:lang(en)`.
- Unbounded has no Devanagari. Hindi/Marathi display text falls back to Noto Sans Devanagari 800 at **0.82×** the size to match optical weight (`--deva-display-scale: .82`).
- Numbers always use Western digits (SDD §16.5).

---

## 4. Space, layout, shape

- **Spacing scale (px):** 0, 2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 128 (Tailwind default 4-px scale; don't invent new values).
- **Radii:** `--radius-xs: 2px` (readout tags, specimen chip), `--radius-sm: 4px` (inputs, badges), `--radius-md: 6px` (buttons, cards: **the default**), `--radius-lg: 10px` (sheets, dialogs, Copilot panel), `--radius-pill: 999px` (toggles, avatar). The instrument look is mostly sharp: **never use radius > 10 px except pills**.
- **Borders:** 1 px hairline: light `#CFCBBF`, dark `#34372F`. Dividers inside cards: light `#E0DDD4`.
- **Elevation (shadows):**
  - `--shadow-1: 0 1px 0 rgba(17,17,18,.06)` (cards)
  - `--shadow-2: 0 12px 32px -16px rgba(17,17,18,.28)` (popovers, menus)
  - `--shadow-3: 0 24px 64px -24px rgba(17,17,18,.45)` (dialogs, Copilot panel)
  - Dark theme uses no shadows; use `#34372F` borders + 1 px top highlight `rgba(244,243,240,.04)`.
- **App shell grid:**
  - Sidebar 248 px (collapsed 64 px at < 1280 px wide or when toggled).
  - Top bar 56 px.
  - Copilot: a floating bar (max-w 680, h 56) at the bottom-centre of content; the full view is a 520 px right sheet (full screen < 1024 px).
  - Content max-width 1440 px; page padding 24 px (16 px < 768 px).
  - 12-column content grid, 24 px gutters.
- **Breakpoints:** `sm 640`, `md 768`, `lg 1024`, `xl 1280`, `2xl 1536` (Tailwind defaults).
- **Showcase grid:** 12 columns, side margins `clamp(20px, 4vw, 56px)`, gutters `clamp(12px, 1.6vw, 24px)`. Corner readouts sit 24 px from the viewport edges (Igloo corners).
- **Density:** table rows 40 px (compact 32 px), form fields 36 px tall (44 px on touch < 768 px).

---

## 5. Motion system (v1.4)

> The inspirations share one habit: **motion explains state**. Igloo scrambles text as data arrives and glitches on transitions; Lando's surfaces react to the cursor; Oryzo stays quiet and lets transitions carry the drama; Bruno uses one click sound with pitch variation; Messenger guides with characters, not arrows. HerbProof uses the same rule. Every animation below either confirms an action, reveals data, or moves attention. None is decorative.

### 5.1 Tokens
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

### 5.2 Rules
1. **Enter fast, exit faster.** Exits use 60–70% of the enter duration.
2. **One choreography per view**: max 5 staggered groups, 30 ms apart (app) or 80 ms apart (showcase).
3. **Never animate layout in the app** (no height/width tweens on tables). Use opacity, transform, clip-path and filter.
4. **Interruptible**: a new hover or click kills the running tween (no queueing; same as `gsap.killTweensOf`).
5. **Reduced motion**: every catalogue entry names its fallback. Default fallback = instant state + ≤ 120 ms opacity.
6. **Libraries**: Motion (framer-motion) for `/app`; GSAP + ScrollTrigger + Lenis only on showcase routes.

### 5.3 Micro-interaction catalogue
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

### 5.4 Sound map (opt-in; Tone.js on showcase, a single tiny WebAudio click in /app)
Ambient pad (landing); glass tick (scene change); resin crack (dissolve); click (MI-30); balanced tick (MI-12); chime (MI-21); Copilot "listening" up-chirp and "done" down-chirp (−30 dB). Never sound on errors.

### 5.5 Performance guardrails
Animate only `transform`, `opacity`, `filter` (≤ 8 px blur on ≤ 12 elements at a time) and `clip-path`. Long lists use MI-09 on hover only (no enter stagger beyond the first 12 rows). Scramble uses fixed-width spans updated by a single rAF loop for all active instances.

## 6. Iconography and illustration
- **Icons:** `lucide-react`, stroke 1.5, sizes 16 (dense), 20 (default), 24 (showcase). Colour inherits.
- **Custom glyphs** (SVG, 1.5 px stroke, drawn on a 24 grid) in `components/icons/`: `RootIcon`, `MortarIcon`, `ResinBlockIcon`, `SpecimenJarIcon`, `ContourIcon`, `LeaderLine`.
- **Herbarium sketches** (Oryzo O-7): line art in `public/sketches/*.svg`. Stroke `#111112` at 1.25 px on cream, or `#F4F3F0` at 60% on dark. They show botanical studies (whole plant, root cross-section, leaf venation) with **Devanagari and Latin hand-lettered labels** (e.g. "अश्वगंधा · Withania somnifera · मूल / root"). They are drawn as original SVG paths. For a quick path, trace public-domain botanical plates (pre-1929, e.g. Köhler's Medizinal-Pflanzen, 1887) and credit them in `/credits`.

---

## 7. The seven loud moments (where drama is allowed)
| # | Moment | Tech | Spec |
|---|---|---|---|
| 1 | **Loader "Proofing…"** | DOM + CSS | `screens/01-landing.md` §2 |
| 2 | **Landing hero: the specimen** (rendered resin block with root, scanner band, cursor lens; type colliding around it) | R3F + custom shader + posters from `tools/specimen-render` | `screens/01-landing.md` §3 |
| 3 | **Landing scroll story** (Igloo + Oryzo) | R3F + GSAP ScrollTrigger + Lenis | `screens/01-landing.md` §4 |
| 4 | **Sandbox tiny planet** (Messenger) | R3F | `screens/02-sandbox.md` |
| 5 | **Recall moment** on the trace page | React Flow + CSS/SVG | `screens/21-trace.md` §5 |
| 6 | **Copilot activation + visible agent** (Oryzo rainbow ring; ghost cursor driving the UI) | CSS conic + Motion | `screens/30-copilot-panel.md` |
| 7 | **404 physics tray** (Bruno) | R3F + @react-three/rapier | `screens/31-system-states.md` §6 |

---

## 8. 3D language (shared by moments 2, 3, 4, 7)

### 8.1 Renderer
- `@react-three/fiber` + `@react-three/drei` + `@react-three/postprocessing`. Default WebGL2. WebGPU is out of scope for v1.0.
- `dpr={[1, isMobile ? 1.5 : 2]}`, `gl={{ antialias:false, powerPreference:"high-performance", alpha:false }}` with SMAA from postprocessing.
- Tone mapping `ACESFilmic`, exposure 1.0, `outputColorSpace = SRGB`.
- Pause rendering (`frameloop="demand"` + `invalidate`) when the canvas is off-screen (IntersectionObserver) or the tab is hidden.
- Feature detection: if WebGL2 is not available, or `navigator.hardwareConcurrency <= 4 && deviceMemory <= 4`, show the poster image. A **"Lite mode" toggle** in the footer lets users force posters.

### 8.2 Resin material (the brand material)
```ts
new MeshPhysicalMaterial({
  color: "#F6D08A", transmission: 1, thickness: 1.2, ior: 1.52,
  roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08,
  attenuationColor: new Color("#E8A33D"), attenuationDistance: 0.6,
  specularIntensity: 0.8, envMapIntensity: 1.1,
})
```
- Environment: drei `<Environment preset="studio" />` at intensity 0.6 (bundled locally, not CDN) plus one warm key light `#FFE2B0` at intensity 2.2 from (3, 4, 2).
- Inside each block: a **procedural root**, a `TubeGeometry` along branching `CatmullRomCurve3`s (1 taproot + 5–9 laterals, radius tapering 0.06 → 0.008), material `MeshStandardMaterial({ color:"#6B4A2B", roughness:.9 })` with vertex noise for bark.
- Powder: `Points`. 8,000 particles desktop / 2,500 mobile, size 0.012, colour `#C9A77A`.
- Block geometry: drei `RoundedBox args={[1.2, 0.8, 0.8]} radius={0.06} smoothness={4}`.

### 8.3 Post-processing
- Bloom: `luminanceThreshold .85, intensity .55, mipmapBlur`.
- ChromaticAberration: idle offset `[0.0012, 0.0012]`. It animates to `[0.004, 0.004]` during scene transitions for 700 ms (Igloo I-7).
- Noise: opacity .035 (film grain, both themes).
- Vignette: offset .3, darkness .55.

### 8.4 Resin dissolve (scene-transition shader)
- A screen-space fullscreen pass that mixes scene A → B with `step(noise(uv*3.0 + t), progress)`. The edge band is 0.04 wide, coloured `#E8A33D` and multiplied ×2.5 for glow. Duration 700 ms `--ease-in-out`.

### 8.5 Readouts in 3D (Igloo I-3)
- Readouts are **DOM elements positioned with drei `<Html>`** (not canvas text). This keeps accessibility and lets the scramble component work.
- Each one has an SVG leader line 1 px `#F4F3F0` at 60% (dark) from the anchor point to a label, offset 48–96 px diagonally. The label is mono 11 px uppercase, 2 px radius, padding 4/6, with a background `rgba(17,17,18,.72)` + `backdrop-filter: blur(6px)`.

### 8.6 Sound (opt-in, Igloo I-6)
- `Tone.js`, generated in the browser (no audio files):
  - an ambient pad (2 detuned sine oscillators at 110/165 Hz through a lowpass at 900 Hz, −22 dB);
  - a soft "glass tick" on each scroll stop (a `MetalSynth` short envelope, −28 dB);
  - a resin-crack noise burst on dissolve (−26 dB).
- The toggle reads `SOUND: OFF` / `SOUND: ON` (mono 11 px). Its state is saved in localStorage key `hp.sound`. Audio starts only on a user gesture.

---

## 9. Components (behaviour + exact styling)
> Base: shadcn/ui (Radix) generated into `components/ui`, then restyled to these specs. Domain components live in `components/domain`.

### 9.1 Button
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

### 9.2 Inputs
- Height 36 (44 on touch), radius 4, border `#CFCBBF`, bg `#FBFAF7`, text-base. Placeholder `#55574F` at 70%. Focus: the global lime focus ring; border becomes `#111112`.
- Error: border `#FF6A13`, helper text `#A33700` text-xs with `alert-circle` 14 px. Disabled: bg `#ECEAE4`, text `#55574F`.
- Labels: text-xs 500 `#111112`, 6 px above the field. Required marker: `·` in saffron after the label plus `aria-required`.
- **QtyInput**: mono font, right-aligned, suffix unit chip (`kg`/`q`) inside on the right (bg `#ECEAE4`, 2 px radius, mono 11). Up to 3 decimals in kg. It shows the grams conversion below as helper text: `= 120,000 g`.

### 9.3 Readout (`components/domain/Readout.tsx`)
- Layout: label on top (text-2xs mono uppercase `#55574F`), value below (mono 500, size prop `sm`=13, `md`=16, `lg`=28, `xl`=36, tnum). Optional unit suffix in `#55574F`.
- Optional `leader` prop: renders a 1 px line (SVG) from a dot (4 px) to the label.
- Value changes animate with Scramble (codes) or NumberRoll (numbers).

### 9.4 SpecimenChip (lot code chip)
- Inline-flex, height 24, padding 0 8 0 4, radius 2, border 1 px `#CFCBBF`, bg `#FBFAF7`.
- Left: a 16 × 16 **resin swatch** (resin gradient + highlight, radius 2). Then the code in mono 12 / 500 `#111112`.
- If there is an investigation flag: a saffron dot (6 px) at the swatch's top-right with the pulse.
- If recalled: the swatch becomes solid `#FF6A13` and a `RECALLED` micro-badge (text-2xs mono, saffron light style) follows the code. Never strike through codes; they must stay legible.
- Hover: border `#111112`. Click → `/app/lots/[code]`.

### 9.5 StatusBadge
- Height 22, padding 0 8, radius 4, text-xs 500, icon 14 left, colours from §2.3. For lot status, transfer status, test order status, result status, review status, evaluation verdict.
- Text is a localised label from `messages/*.json` (`status.lot.ACTIVE`…), never the enum literal.

### 9.6 EvidenceBadge
- From §2.4. Height 20, text-2xs mono uppercase, icon 12.

### 9.7 MassBalanceBar
- Full-width row, height 56, radius 6, border hairline, bg `#FBFAF7`, padding 12 16.
- Left: `IN` readout (sum of inputs). Middle: a horizontal stacked bar 8 px tall with segments for outputs (ink), losses by category (resin, with hatch pattern per category), and samples (stone). A remaining/over segment is either an empty dashed outline (under) or saffron overflow beyond 100% (over). Right: `OUT + LOSS` readout.
- Status pill on the far right: `BALANCED` (lime light style) / `UNDER 2.500 kg` (resin) / `OVER 0.750 kg` (saffron).
- Updates live as the user types (debounced 100 ms) with NumberRoll. `aria-live="polite"` announces the status change.

### 9.8 DispositionAllocator
- Three rows: ACCEPT (lime dot), QUARANTINE (resin dot), REJECT (saffron dot). Each row has a label and a QtyInput, plus a mini bar showing that row's share.
- Footer: `UNDER REVIEW 179.500 kg` and `REMAINING 0.000 kg`. Remaining is coloured lime at 0, resin above 0, saffron below 0.
- The decide button stays disabled until remaining = 0.000 and a reason has ≥ 10 characters.

### 9.9 SpecEvalTable
- Columns: Parameter (name + code in mono 11), Result (mono, value + unit, with `< LOQ` handling), Limit (mono, e.g. `≤ 10.0 ppm`), Verdict (StatusBadge), Rule (text-xs `#55574F`, e.g. `MAX ≤ 10.0 · v2`).
- Row height 40. NON_CONFORMING rows get a 3 px saffron left border and a `#FFF1E8` bg. MISSING rows get a resin left border.
- Header: overall verdict as a large chip (PASS lime / FAIL saffron / INCOMPLETE resin) + "Spec v2 · pinned on TO-2026-000041".

### 9.10 Timeline (lot history)
- A vertical rail at 1 px `#CFCBBF` 16 px from the left. Event node: an 8 px circle (fill by event kind: lime=signed/decided, ink=operation, resin=transfer, saffron=investigation/recall, stone=draft/amend).
- Each event shows: a title in text-sm 500, an actor and org in text-xs `#55574F`, a time in mono 11 to the right (`14 DEC 2026 · 10:42`), `via COPILOT` as a lime-outline micro-badge when applicable, and expandable before/after JSON (mono 12, collapsed by default).

### 9.11 LineageGraph (React Flow)
- Background: contour-line pattern (SVG pattern, §2.5) plus a 24 px dot grid at `#E0DDD4`.
- **Node**: 220 × 76, radius 6, bg `#FBFAF7`, border 1 px `#CFCBBF`, shadow-1.
  - Row 1: SpecimenChip + StatusBadge (sm).
  - Row 2: material in text-xs, `120.000 kg` in mono 13, holder org in text-xs `#55574F`.
  - Focus node: 2 px ink border + lime 4 px top bar.
  - Flagged node: dashed saffron border + pulse dot.
  - Recalled node: saffron 4 px top bar.
- **Edge**: smoothstep, 1.5 px `#7F8177`, label = qty in mono 11 on a cream pill. The recall path: animated dashes (`stroke-dasharray 6 6`, offset animation 1 s linear), stroke `#FF6A13`, 2 px.
- Controls: zoom +/−, fit, and "Upstream / Downstream / Both" segmented control. Minimap bottom-right at 160 × 100.

### 9.12 DataTable
- TanStack Table. Header row 36 px, bg `#ECEAE4`, text-2xs mono uppercase `#55574F`, sticky.
- Body rows 40 px, hairline dividers. Hover bg `#F4F3F0`. Selected row: 2 px lime left border.
- Numeric columns are right-aligned mono. Empty: EmptyState component inside the table body.
- Pagination: cursor "Load more" button (secondary, full width) + "Showing 25 of 25+" mono 11.

### 9.13 Tabs
- Text-sm 500 `#55574F`; active `#111112` with a 2 px lime underline (slides). Height 40, gap 24. A count badge (mono 11 in a `#ECEAE4` pill) is optional.

### 9.14 Cards and panels
- Card: bg `#FBFAF7`, border hairline, radius 6, shadow-1, padding 20 (16 on mobile). Card header: title text-lg + optional readout on the right.
- Section header in the app: text-2xs mono uppercase label (e.g. `CUSTODY`) above a text-lg title.

### 9.15 Toasts (sonner)
- Bottom-right, 360 px wide, bg `#111112`, text `#F4F3F0`, radius 6, a left 3 px status bar (lime/saffron/resin), 400 ms enter from the right. Duration 5 s; errors 8 s with a "Copy error code" action.
- **Achievement toast** (Bruno B-2): lime bg, ink text, Unbounded 600 14 px title, an 18 px trophy icon, spring enter. Sandbox only.

### 9.16 Dialog and Sheet
- Dialog: max-w 520, radius 10, shadow-3, padding 24; overlay `rgba(17,17,18,.5)` + 2 px blur.
- Sheet (right): 480 px, used for node details and evidence preview.

### 9.17 Command palette (⌘K)
- cmdk. 640 px wide, top 20vh, input 48 px text-md, groups (Lots, Orders, Reviews, Actions, Navigate) with mono group labels. Items show an icon and label with a shortcut on the right in a mono 11 keycap style (border hairline, radius 4, padding 2 6).

### 9.18 Copilot: floating bar + on-screen actuation (v1.3)
- **CopilotBar**: bottom-centre of every `/app` screen; max-w 680, height 56, radius pill, `bg-card`, 1 px `border`, `shadow-3` (dark: border only); sticky 20 px from the bottom.
  - Left: the **orb** (40 px `ink` circle, `lime` mic; activation ring while listening/running).
  - Middle: the input or the run status (step sentence 13/500, `step n / N` mono 11, a 3 px progress bar in #9DBF00, speed segmented `1× · 2× · ⚡`, **Stop · Esc** with `bad-border`).
  - Right: a `⌘J` keycap and an expand button `⤢` (36 px round).
- **GhostCursor**: a 22 px `ink` arrow with a 1.5 px `lime` stroke + a lime name tag (mono 11, ink text, radius 4) offset 14 px. Travels on an eased curve (`--ease-in-out`, 280–600 ms by distance).
- **Touched element ring**: 2 px `lime` box-shadow ring, fades in over `--dur-2`; a completed field gets a 12 px ✓ in `ok-fg` after its label.
- **RunCard**: sticky card with a `#9DBF00` border + 1 px `lime` outer ring; header `COPILOT IS WORKING · n / N` (mono 11, `ok-fg`) + a timer; the utterance quoted in `fg-muted`; a step list (✓ lime disc · ● #9DBF00 ring · ○ `border` ring); Stop · Esc, Take over; a one-line take-over hint.
- **ConfirmChip**: anchored 12 px above the target button; 340 px; 1 px `ink` border; radius 10; shadow-3. Title "Click “Submit lot”?", readback mono 12, Stop / Edit (initial focus) / **Confirm click** (accent).
- **Full view**: a right sheet 520 px with header (Copilot, EN·हि·म, speed, collapse `⤡`), thread, RunCards, the confirm card, suggestions, input + orb.

### 9.19 EmptyState
- Centered, max-w 360. A 96 px herbarium sketch (line art), a text-lg title, a text-sm `#55574F` body, and one primary action. Copy is always actionable: "No lots yet. Record your first harvest."

### 9.20 Skeletons
- `#ECEAE4` blocks with a shimmer gradient moving 1.2 s linear (off under reduced motion). The shape matches the final layout exactly (no generic bars).

---

### 9.21 Walkthrough components
- **StoryBubble** (Messenger): avatar disc 32px with the character initial, name in mono 11, bubble `bg-card` + `border`, radius 10 10 10 2, 14px text, max 320px, a task line with a lime check when done. Appears above a planet station or anchored to an app element.
- **TourCoachMark** (in-app): 320px card anchored by a 1px `hud` leader line to a highlighted element (2px `lime` ring + dimmed rest at `overlay`). Header "STEP 3 / 9 · FOLLOW THE LOT" mono 11, title 14/600, Kalam hint line, buttons Back / Next (Next disabled until the real action fires), "Skip tour".
- **HudFrame** (Igloo): wraps any scene or hero. 16px corner brackets 1.5px `hud`, crosshair 12px, top-left scene index, top-right coordinates, bottom-left object name, bottom-right scale bar (`0 ─── 10 cm`).
- **AchievementsBoard** (Bruno): 4×2 grid of 120px tiles, locked = dashed `border` + `fg-faint` glyph, unlocked = `lime` fill with ink glyph and name.

## 10. Content and voice
- **Voice:** precise, calm, a little dry (Oryzo humour), **only** on showcase pages and empty states. Workspace copy is plain and literal.
- Codes are never translated. Units are always shown (`kg`, `ppm`, `cfu/g`). Dates use `14 Dec 2026` (UI) or `14 DEC 2026 · 10:42` (mono readouts).
- Microcopy examples:
  - Mass balance blocked: "Inputs and outputs differ by 2.500 kg. Record it as a loss or fix the quantities."
  - RESERVED via Copilot: "I can't sign results. I've opened the sign-off screen with everything filled in. You make the call."
  - Cold start: "Waking the server. Free tier, about a minute. Worth it."

---

## 11. Accessibility checklist (applies to every screen)
- Contrast is AA minimum: body text 4.5:1, large 3:1, UI components 3:1.
- Every interactive element can be reached by keyboard. Focus is visible (lime ring). There are skip links.
- Status is never conveyed by colour alone (icon + text).
- 3D canvases: `aria-hidden="true"`; all information is duplicated in DOM text; `prefers-reduced-motion` is respected.
- Forms: labels, `aria-describedby` for helpers/errors, error summary at top on submit.
- Live regions: Copilot streaming (`aria-live="polite"`), toasts, MassBalance status.
- `lang` attribute switches per locale; Devanagari line-height rule (§3.4).
- Touch targets ≥ 44 px on < 768 px.
