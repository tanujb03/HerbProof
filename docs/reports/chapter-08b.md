# HerbProof: report for chapter 08b (P56b): motion kit, plus the owner's steps 0–4

> Period: 20–22 Dec 2026, in two sittings with an owner reboot between them. Written so the owner can check direction and decisions against `docs/SDD.md`, the design system (DS §5) and the promptbook, alone or with another Claude chat. Every claim is backed by the repo (`docs/progress.md`, commits) or by a run I did: tests, the browser, Lighthouse.

## 1. Summary
- **Done:**
  - **The owner's steps 0–4:**
    - disk layout;
    - "Sessions and quality tools" in CLAUDE.md;
    - reviewed Hindi/Marathi strings committed;
    - the lot form follows the API `Form` enum;
    - CI checked.
  - **P56b, the motion kit.** All 32 catalogue entries (MI-01…MI-32) are built as primitives in `apps/web/src/components/motion/`, and wired into the components that already exist. There's a live `/dev/motion` page showing both themes, plus a reduced-motion Playwright test.
  - **Code review:** run on the chapter's diff. All 6 findings fixed, with regression tests where they're testable.
- **Commits:** 8 (`7785682` … `f6944bf`, plus this report), all authored by the owner, with no trailers.
- **Tests: 744 passing**, up from 714:

  | Package | Tests |
  |---|---|
  | eslint-config | 12 |
  | shared | 49 |
  | web | **111** (+30) |
  | api | 572 |

  Playwright: 5 passing against the dev stack (3 new motion tests + the 2 shell smoke tests), and 3 passing against the production build (the two `/dev/motion` tests skip there, since that page 404s in production).
- **Lighthouse performance on `/app/lots`** (production build, signed in as the sandbox processor, median of 3 runs each):

  | Device | Before | After |
  |---|---|---|
  | Mobile | 74 | **74** |
  | Desktop | 77 | **83** |

  The acceptance limit was "no drop over 3 points": nothing dropped. The desktop gain is mostly lower TBT. I didn't optimise for it, so treat it as noise in my favour.
- **Owner attention:**
  - **Delete `D:\Tools\to-delete\`** (1.4 GB). D: is at **4.4 GB free**.
  - Docker compaction (`scripts/compact-docker-disk.ps1`) still hasn't run.
  - **CI is green on `f6944bf`.** The first run after the report failed on a new upstream advisory, not on code (§7).

## 2. Owner steps 0–4 (first sitting, 20 Dec)
| Step | Result |
|---|---|
| 0 · Disk | The move to `C:\herbproof-cache` was abandoned. Windows grew `C:\pagefile.sys` to 18.3 GB mid-copy and C: hit 0 bytes. Everything went back to D:, and you chose "keep heavy caches on D:". The launchers (`D:\Tools\bin\herbproof*.cmd`) now also set `pnpm_config_store_dir`, `pnpm_config_cache_dir` and `PLAYWRIGHT_BROWSERS_PATH=D:\Tools\ms-playwright`. The layout table is in `progress.md` → Environment. After the reboot, C: has 19–21 GB free (the pagefile is back to 12.9 GB) |
| 1 · Sessions and quality tools | New section in the root CLAUDE.md (`1a8f804`) |
| 2 · Translations | `7785682 i18n: reviewed hi/mr strings`; the i18n tests and the web suite passed. Voice note for P8x: the Copilot resumes on "जारी रखें" (hi) and "सुरू ठेवा" (mr) as well as "continue" |
| 3 · Lot form | `da1ffd9`: screen 08 and the promptbook use FRESH · DRIED_WHOLE · CUT · POWDER · OTHER, with no Extract. The canvas still shows the old list (drift logged). Closes chapter 08 open item 4 |
| 4 · CI | Green on `84e9053` (P56) and on `ba873ab` (the handoff) |

## 3. What P56b built
### 3.1 The pieces
- **One gate** (`motion/config.ts`):
  - `useReducedMotion()` is true when the OS asks for reduced motion, or inside `<MotionPreference reduce>` (the `/dev/motion` toggle). It's hydration-safe (§4.1).
  - The same file holds the tokens as numbers: `DUR`, `EASE`, `SPRING`, and `exitMs` (rule 1: exits run at 65% of the enter).
- **CSS side** (`styles/motion.css`):
  - Keyframes for every CSS-driven entry. Only transform, opacity, filter and clip-path move, plus stroke-dashoffset for the SVG draws the catalogue names.
  - Each entry's reduced-motion fallback, applied under the OS media query **and** under `[data-motion='reduce']`.
  - A new Tailwind variant, `reduced:`, does the same in class names.
- **Catalogue as data** (`motion/catalogue.ts`): id → name, surface, primitive and fallback. `/dev/motion` renders from it, and a test pins MI-01…MI-32 in order.

### 3.2 Entries and where they live
| Id | Primitive | Wired into |
|---|---|---|
| MI-01 | `Scramble` (triggers `view` / `change` / `hover`, `durationMs`, `delayMs`; one shared rAF loop) | PageHeader kicker, Readout, StatusBadge label, SaveReadout, LeaderLine |
| MI-02 | `NumberRoll` | Readout, MassBalanceBar, DispositionAllocator REMAINING |
| MI-03 | `FocusIn` (`show` / `app`; CSS, so it runs from first paint) | PageHeader title |
| MI-04 | `LinkWipe` / `linkWipeClass` | (screens) |
| MI-05 | `Magnetic` + `MagneticLabel` (fine pointers only) | (showcase) |
| MI-06/07/08 | `ArrowNudge`; press and focus ring in Button | Button |
| MI-09 | `rowHoverClass` + `PreviewCrossfade` | (list screens) |
| MI-10 | swatch tilt and highlight slide | SpecimenChip |
| MI-11 | `useGlitch` + `GlitchSlices` (`GlitchSwap` for other content) | StatusBadge, on live changes only |
| MI-12 | `useSettle`, `SettleSheen`, `SettleFlip`, `balanceSegmentClip` | MassBalanceBar |
| MI-13 | `useReadyPulse` | DispositionAllocator's Decide button |
| MI-14 | `SaveReadout` (labels from the caller: `lots.create.autosave.*` + `formatClock`) | (lot create) |
| MI-15 / MI-16 | `DrawTick`; `ShakeOnError` (Web Animations, so the field keeps focus) + `ErrorMessage` | (forms) |
| MI-17 / MI-27 | `SlidingIndicator` (transform-only bar) | Tabs; the command palette (its open timing too) |
| MI-18 | `RouteTransition` | `app/[locale]/app/template.tsx` |
| MI-19 | `ResinWipeProvider` / `useResinWipe` | (showcase ↔ auth ↔ app) |
| MI-20 | CSS overrides of Sonner's enter/exit and the growing status bar | Toaster |
| MI-21 | `Achievement` / `showAchievement` | (sandbox) |
| MI-22 | `Pulse` (phase from `useId`) | SpecimenChip |
| MI-23 | `DrawPath` + `RingFlash` | (trace graph) |
| MI-24 / MI-25 | `GhostCursor`; `ActivationRing` | (Copilot) |
| MI-26 | `SkeletonSwap` | (lists, detail) |
| MI-28 / MI-29 / MI-31 | `LeaderLine`; `MagnifierLens`; `Dwell` | (lot header / showcase) |
| MI-30 | `sound.ts`: click, tick, chime, chirps, all synthesized; OFF by default | MassBalanceBar tick, Achievement chime |
| MI-32 | `revealTheme` (View Transitions circle; 240 ms colour cross-fade fallback) | `useTheme().setTheme(pref, origin)`, ThemeToggle |

"(…)" = built and demoed on `/dev/motion`; the screen prompts wire them, per the promptbook rule "use these primitives only".

### 3.3 `/dev/motion`
- 32 live demo cards, each with a Replay control where useful.
- Shown in a light and a dark column, with a "Reduced motion" switch.
- Screenshots in `docs/reports/assets/chapter-08b/`:
  - `dev-motion-{1440,390}-{light,dark}.png`;
  - `dev-motion-1440-light-reduced.png`;
  - mid-animation frames: `mi-11-mid.png` (the badge label scrambling), `mi-12-mid.png` (sheen and roll), `mi-27-palette.png` (the bar on the highlighted item), `mi-21-toast.png`.

## 4. Decisions worth checking (with reasons)
1. **Our own reduced-motion hook.** Motion's `useReducedMotion` read `matchMedia` during hydration. With reduced motion on, React logged a hydration mismatch on `/dev/motion` (I saw it in the browser). The gate is now `useSyncExternalStore`: the server value is `false`, and React re-renders with the OS value right after hydrating.
2. **First-paint effects are CSS, not Motion.** Route enter (MI-18) and title focus-in (MI-03) are CSS keyframes. Motion's SSR output would ship `opacity: 0` until hydration, which on mobile (about 1.4 s TBT) would push LCP out. This is why the Lighthouse numbers held.
3. **MI-12 resizes segments with `clip-path`, not `scale`.** Scaling stretches the loss hatching; clip-path is on DS §5.5's allowed list (deviation logged).
4. **MI-13 pulses when Decide un-dims**: 0.000 kg left **and** a reason of at least 10 characters. Otherwise the ring would pulse on a button that's still disabled.
5. **No outgoing route fade.** The App Router unmounts the old page at once. React's `<ViewTransition>` is still experimental in Next 16.5, so I didn't adopt it.
6. **Sound is synthesized and off everywhere by default** (`hp.sound`). There's no click sample file in the repo, so I didn't add one.
7. **The sliding bar measures against its own `offsetParent`**, not a ref from its parent: a parent's ref isn't attached yet when a child's layout effect runs. That was the first bug I found in the browser (§7).
8. **Enter animations use fill-mode `backwards`** (from the code review). A filled transform or opacity would leave a containing block and stacking context on every tab panel and every `/app` page.

## 5. Code review (`/code-review high` on `84e9053..HEAD`)
All 6 findings fixed in `9139ffb`:

| # | Finding | Fix |
|---|---|---|
| 1 | StatusBadge: the new wrapper took the caller's `className`, so the lineage graph's 18 px badges and the 32 px verdict chip lost their sizing | The badge is the root again; the glitch slices render inside it and inherit its padding and flex layout. Regression test |
| 2 | Quick theme toggles: a skipped view transition rejects `ready` → unhandled rejection | `.catch(() => undefined)`; checked with three rapid toggles in the browser (no console errors) |
| 3 | SaveReadout: a second save in the same minute came back already muted | Mute keyed on a save counter, not on the label. Regression test |
| 4 | `.panel-in` / `.route-enter` with fill `both` leave a containing block and stacking context | `backwards` for every enter animation |
| 5 | `showAchievement`: the global toast frame clipped and framed the lime card | Per-toast classes neutralise the frame; checked in the browser (the li and the card are both 360 × 60) |
| 6 | ResinWipe under reduced motion still slid the panel | Snap into place, then a 120 ms fade only |

## 6. All deviations in this chapter (details in `docs/progress.md` → Deviations)
1. MI-12 uses clip-path instead of scale.
2. MI-18 has no outgoing fade.
3. MI-04 uses `scaleX` with a swapped origin, which looks the same as a clip-path wipe.
4. MI-13 triggers when Decide un-dims.
5. The reduced-motion gate is our own hook.
6. Sound is synthesized and off by default.

No rule R1–R15 is touched: this chapter changes only the web.

**Quality tools:**
- `frontend-design` wasn't used: no product screen was built (`/dev/motion` is a dev page).
- The `playwright` plugin is now installed. I still used the repo's pinned `@playwright/test`, because its browsers live on D:. The plugin's `npx @playwright/mcp@latest` would fetch its own copy.

## 7. Incidents
- **C: filled up mid-copy** (20 Dec). The pagefile grew while I was copying the pnpm store, and C: hit 0 bytes. I moved everything back. The session's permission check blocks `rm -r`, so I parked the leftovers in `D:\Tools\to-delete\` for you.
- **The sliding indicator never measured.** Unit tests passed, but in the browser the bar stayed hidden; the visible underline was the static fallback. Cause: the child-before-parent effect order (decision 7). Found by sampling the DOM mid-animation.
- **Hydration mismatch under reduced motion**: decision 1. Found by screenshotting with `reducedMotion: 'reduce'`.
- **CI audit went red on a new upstream advisory.** GHSA-f763-mv98-7rv9 (high): mysql2 ≤ 3.24.6 has a SQL injection. It reached us through `better-auth`'s optional mysql2 peer, which pnpm installs; HerbProof runs on Postgres and never loads it.
  - Fix: the same treatment as the earlier security pins, an override `mysql2@<3.25.0: 3.26.7` in `pnpm-workspace.yaml` (`f6944bf`).
  - Checked: audit clean at high, api 572 ✓, typecheck ✓, CI green.
- **Known dev-only warning** (from P56, unchanged): React notes the theme `<script>` when the layout is re-created on the client.

## 8. Open items
| # | Item | Who | When |
|---|---|---|---|
| 1 | **Delete `D:\Tools\to-delete\`** (1.4 GB). D: has 4.4 GB free | **Owner** | Soon |
| 2 | **Run `scripts/compact-docker-disk.ps1`** (UAC prompt) | **Owner** | Soon |
| 3 | Wire the not-yet-used primitives on their screens: MI-04/09/14/15/16/26 in forms and lists, MI-23 on the trace graph, MI-24/25 in the Copilot, MI-19/21/29/31 on the showcase | Agent | Screen prompts (P57+) |
| 4 | Screens canvas still shows the old lot-form list (Extract) | Owner (canvas) | Any time |
| 5 | Playwright in CI (needs API + DB + seeded sandbox) | Agent | P9x |
| 6 | Smoke-account cleanup; `jit=off` for the app role; Prisma warning; CopilotKit zod advisory | As before | P95 / upgrades |

Closed: chapter 08 items 2 (string review), 4 (lot form enum) and 6 (motion catalogue).

## 9. How to verify
- `git log --oneline 84e9053..HEAD` lists 6 commits plus this report, all authored by the owner, with no trailers.
- **Tests:** `pnpm lint && pnpm typecheck && pnpm test` (Docker running) gives 744.
- **E2E:**
  1. `docker compose -f infra/docker-compose.yml up -d`.
  2. `pnpm dev`.
  3. `PLAYWRIGHT_BROWSERS_PATH=D:/Tools/ms-playwright pnpm --filter @herbproof/web e2e` gives 5 passed (5 skipped by design: each test runs on one viewport).
- **Look at it:**
  - `http://localhost:3000/dev/motion`: Replay buttons, then flip "Reduced motion";
  - `/app` (via sandbox): theme switch from the avatar menu, the ⌘K palette bar, `g l` to Lots (route fade).
- **Lighthouse:**
  - Commands: `next build && next start`, then Lighthouse 13.9.1 on `/en/app/lots` with the session cookie from `sandbox.switchUser`. Chrome is Playwright's Chromium (`CHROME_PATH`).
  - Results: `docs/reports/assets/chapter-08b/lighthouse-app-lots-{before,after}.json`.
- **CI:** green on `f6944bf` (contains all of P56b, the review fixes and the mysql2 pin). Two runs were cancelled because a newer push superseded them, and `e3d8eca` failed only on the audit (§7).
- **Code most worth a second opinion:**
  - `components/motion/{config,SlidingIndicator,Scramble,GlitchSwap,Settle}.tsx`;
  - `styles/motion.css` (the reduced fallbacks);
  - `components/domain/MassBalanceBar.tsx` (the clip-path segments).

## 10. Next
**Chapter 09 starts with P57 · Auth + invite screens.** New session, as CLAUDE.md now says.
