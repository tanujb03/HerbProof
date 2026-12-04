# Chapter 08 · UI foundation (run on 14 Dec, before the first screen)

### P50 · Tokens, fonts, themes, lint guard
**When:** Day 5 morning (14 Dec) · **Design:** design system §2–§5 · **Depends on:** P04

**Goal:** the visual base that every screen uses: two themes (light paper / dark night lab), six font families, and a lint rule that forbids raw colours.

**Do exactly this:**
1. Copy `docs/design/tokens.css` **verbatim** to `apps/web/src/styles/tokens.css`. Do not edit the copy; regenerate it with `python tools/build-tokens-css.py` when `tokens.json` changes. Here is the exact content as of this prompt, for verification:
{{EMBED:file:docs/design/tokens.css}}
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
{{EMBED:ds:### 9.1 Button}}
{{EMBED:ds:### 9.2 Inputs}}
{{EMBED:ds:### 9.13 Tabs}}
{{EMBED:ds:### 9.15 Toasts}}
{{EMBED:ds:### 9.16 Dialog and Sheet}}
{{EMBED:ds:### 9.17 Command palette}}
3. Button variants in `cva`: `primary | accent | secondary | ghost | danger | link`; sizes `sm | md | lg | icon`; a `loading` prop (spinner replaces the leading icon, `aria-busy`). The accent showcase variant renders a trailing `→` that moves 4 px on hover over `--dur-2`.
4. Focus: rely on the global `:focus-visible` ring from tokens.css; remove shadcn's `ring-*` classes.
5. Add `src/components/ui/__stories__/` **or** a `/dev/ui` page that renders every variant in both themes (choose the `/dev/ui` page; there is no Storybook, to keep deps light).

**Acceptance:** `/dev/ui` matches the Button, Inputs, Tabs, Toasts, Dialog and Command cards of the Design System in both themes.
**Commit:** `feat(web): shadcn primitives restyled to Specimen tokens [DS §9]`

---

### P52 · Domain components I (quantities and status)
**When:** 14 Dec · **Depends on:** P51

**Build these in `src/components/domain/`, each with a Vitest + Testing Library test. Follow each spec exactly:**
{{EMBED:ds:### 9.3 Readout}}
{{EMBED:ds:### 9.4 SpecimenChip}}
{{EMBED:ds:### 9.5 StatusBadge}}
{{EMBED:ds:### 9.6 EvidenceBadge}}
{{EMBED:ds:### 9.7 MassBalanceBar}}
{{EMBED:ds:### 9.8 DispositionAllocator}}
{{EMBED:ds:### 2.3 Semantic status colours}}
{{EMBED:ds:### 2.4 Evidence badges}}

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
{{EMBED:ds:### 9.9 SpecEvalTable}}
{{EMBED:ds:### 9.10 Timeline}}
{{EMBED:ds:### 9.11 LineageGraph}}
{{EMBED:ds:### 9.12 DataTable}}
{{EMBED:ds:### 9.14 Cards and panels}}
{{EMBED:ds:### 9.19 EmptyState}}
{{EMBED:ds:### 9.20 Skeletons}}
{{EMBED:ds:## 5. Motion}}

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
{{EMBED:screen:00-app-shell.md}}
{{EMBED:screen:00-app-shell-themes.md}}
{{EMBED:ds:### 9.21 Walkthrough components}}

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
{{EMBED:screen:31-system-states.md}}
- `src/components/states/{EmptyState,ErrorState,ForbiddenState,NotFoundState,ColdStart}.tsx`; `app/app/error.tsx`, `app/app/not-found.tsx`, `global-error.tsx`.
- ColdStart: on `apiCold`, show a top banner in the shell **and** the full-card variant on the first data view. It shows a mono timer `WAKING SERVER · 00:23`, retries `/api/ready` every 3 s with jitter, and auto-dismisses on 200.
- The public 404 physics tray is built in P92; until then `not-found.tsx` at the root uses NotFoundState.

**Commit:** `feat(web): system states, cold-start handling, error boundaries [screen 31]`

---

### P56b · Motion kit: the micro-interaction catalogue (MI-01 … MI-32)
**When:** 14 Dec · **Depends on:** P53, P55
{{EMBED:ds:## 5. Motion}}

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
