# Chapter 12 · Showpieces: walkthroughs, landing, 3D, dark-mode pass (6–12 Jan)

> Performance budget for this chapter (fail the prompt if it's exceeded):
> - landing JS for the 3D chunk ≤ 900 KB gzipped, loaded after LCP via `requestIdleCallback`;
> - DPR capped at 1.5 on mobile and 2 on desktop;
> - the canvas pauses off-screen and when the tab is hidden;
> - reduced motion and Lite mode → posters;
> - Lighthouse on `/` ≥ 80 Performance, ≥ 95 Accessibility.
>
> All 3D is procedural (no downloaded models). Colours inside WebGL come from tokens at runtime: `getComputedStyle(document.documentElement).getPropertyValue('--resin')`, re-read on theme change.

### P85 · Dark-mode pass + "Follow the lot" tour
**When:** 6 Jan · **Depends on:** all UI screens, P48 · **Artboards:** every workspace artboard + `MyWorkDark`
1. Dark pass: visit every `/app` route in dark mode with axe; fix contrast (muted text on cards ≥ 4.5:1) and any hard-coded colour the lint rule missed. Run `scripts/dark-audit.ts` (Playwright: screenshot every route in both themes into `artifacts/themes/`, not committed).
2. Tour: `features/tour/steps.ts` defines 9 steps mirroring Story mode (screen 02 table). Each step is `{ id, role, route, anchor: '[data-tour="…"]', title, hint (Kalam), doneWhen: (evt) => evt.name === 'operation.merge' && … }`. Add `data-tour` attributes to the real controls (New lot submit, merge submit, process submit, split submit, receive submit, results submit, sign button, decide button, trace page impact table).
3. `TourHost` listens to the command bus; Next is disabled ("Waiting for you…") until `doneWhen` passes; Skip tour; progress in the profile (`user.tourStep`, add the column) + localStorage fallback; restart from Settings and Help.
4. Story ↔ tour handoff: arriving from the sandbox with `?tour=<stop>` starts the tour at that stop.
{{EMBED:ds:### 9.21 Walkthrough components}}
{{EMBED:screen:00-app-shell-themes.md}}
**Acceptance:** Playwright `tour.spec.ts` completes stops 1–3 by doing the real actions in the sandbox.
**Commit:** `feat(web): dark-mode pass and follow-the-lot tour driven by real commands [DS §2.6, §9.21]`

### P86 · Landing page: DOM, content and layout (no 3D yet)
**When:** 7 Jan · **Depends on:** P50–P53, P82 (eval numbers) · **Artboard:** `Main` (tweak: theme)
**Build every section of the spec below as DOM first**, with posters (static AVIF/SVG) where 3D will go. The page must be complete, accessible and beautiful **without** WebGL; P87–P90 then layer 3D on top.
1. `(marketing)/layout.tsx` loads the showcase fonts and wraps the page in `surface-paper` + `<Grain/>` (an SVG feTurbulence overlay at 3.5%/6% opacity, `pointer-events:none`, `aria-hidden`) + `<ContourField/>` (an SVG of organic iso-lines from `d3-contour` over seeded noise; drifts with a CSS transform animation; static under reduced motion).
2. `(marketing)/page.tsx` sections in order: Loader → TopBar (theme pill) → Hero → LimeMarquee → StoryViewport (DOM claims + scene rail + stats panel; the 3D slot shows the poster per scene) → TechSpecs + Compare → OneMoreThing (Copilot keynote with `<ScriptedCopilotDemo/>` using the real panel components and a timed script) → WalkTheStory → ThePaper → Footer.
3. **Hero collision type**: two absolutely positioned display lines with z-index layering (HERB z1, specimen poster/canvas z2, PROOF z3); a visually hidden `<h1>`. The hero image is `public/posters/hero-{light,dark}.webp` (already in the repo, rendered from `tools/specimen-render`) at 1,120 × 840. Kalam annotations as inline SVG text paths so they can "draw in" (stroke-dashoffset); arrows are hand-drawn SVG paths.
4. Instrument viewport = the `HudFrame` component (brackets, labels, crosshair, scale bar), reused by StoryViewport, the sandbox and the trace page.
5. Marquee footnotes ¹–⁴ link to `#ref-1…4` in ThePaper.
6. TechSpecs numbers are static copy. Compare has 5 rows of words, no icons.
7. Warm-up: `fetch('/api/health')` on mount (fire-and-forget). LIVE LOT polls `/api/public/live-lot` every 30 s, with the waking state.
8. The Paper reads `evals/reports/latest.json` and the R1–R15 table from `packages/shared/src/rules.ts` (create it with names + enforcement + test type, mirrored from SDD §11) at build time. The abstract comes from `docs/paper/abstract.md` (written in P96; until then a 1-line placeholder).
{{EMBED:screen:01-landing.md}}
{{EMBED:ds:### 2.7 Signature devices}}
**Acceptance:** with JS disabled, the page reads top to bottom with posters; Lighthouse ≥ 90/95 at this stage (no 3D yet).
**Commit:** `feat(web): landing page DOM — collision hero, HUD viewport, specs, compare, keynote, walk, paper [screen 01]`

### P87 · 3D foundation: renderer, resin material, procedural root, post-processing, guards
**When:** 8 Jan · **Depends on:** P86
1. Install (pin versions; check the docs first): `three`, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`, `postprocessing`, `gsap` (verify the current licence permits free use incl. ScrollTrigger; record it in ADR-0010 "Showcase motion stack"), `lenis`, `simplex-noise`, `lil-gui`, `tone` (lazy).
2. `src/three/` (exempt from the raw-colour lint): `Stage.tsx` is the one shared `<Canvas>`, mounted `position:fixed` behind the marketing page, with these settings:
   - `dpr={[1, isMobile ? 1.5 : 2]}`;
   - `gl={{ antialias:false, powerPreference:'high-performance', alpha:true }}`;
   - ACES filmic tone mapping, sRGB output;
   - `frameloop="demand"` + `invalidate()` from scroll/pointer, `always` only while the hero is visible.
   An IntersectionObserver and `visibilitychange` pause rendering.
3. `useTokenColors()` reads `--resin`, `--resin-light`, `--resin-deep`, `--root-brown`, `--lime`, `--saffron`, `--paper`, `--frost` and returns `THREE.Color`s, updating on theme change.
4. `materials/resin.ts`: `MeshPhysicalMaterial` with the exact parameters in design system §8.2. Environment: drei `<Environment preset="studio">` **bundled locally** (copy the HDR into `public/env/` and set `files`), intensity 0.6, plus the warm key light.
5. `geometry/root.ts`: a deterministic procedural root from a seed:
   - a taproot `CatmullRomCurve3` of 6 points with a slight bend;
   - 5–9 laterals branching from 20–80% along it;
   - `TubeGeometry` with radius tapering 0.06 → 0.008 via a custom radius function;
   - vertex noise for bark;
   - merge the geometries.
   A unit test asserts that the same seed gives the same vertex count.
6. `objects/SpecimenBlock.tsx`: a RoundedBox 1.2 × 0.8 × 0.8 (radius 0.06) with the resin material and the root inside, plus `<Html>` readouts using the DOM `Readout` component with leader lines.
7. `effects/Post.tsx`: Bloom, ChromaticAberration (idle 0.0012, animatable to 0.004), Noise 0.035, Vignette, plus a custom `ResinDissolve` effect (fullscreen pass mixing two render targets with noise threshold, a 0.04 edge band in resin ×2.5).
8. Guards: `useCanRender()` → false if WebGL2 is unavailable, or `hardwareConcurrency <= 4 && deviceMemory <= 4`, or reduced motion, or Lite mode (`hp.lite`). If false, keep the posters.
9. Posters: `scripts/render-posters.ts` (Playwright) opens `/dev/three-posters?scene=<id>&theme=<t>` and screenshots to `public/posters/<id>-<theme>.avif` (via `sharp`) for the hero + 7 scenes, both themes. Commit the posters.
{{EMBED:ds:## 8. 3D language (shared by moments 2, 3, 4, 7)}}
**Acceptance:** `/dev/three` shows the specimen in both themes at ≥ 55 fps on a mid laptop (log `r3f-perf` numbers); bundle analyser shows the 3D chunk ≤ 900 KB gz.
**Commit:** `feat(three): stage, resin material, procedural root, post-processing, guards, posters [DS §8]`

### P88 · Hero specimen: scanner sweep, cursor lens, loader choreography (v1.3)
**When:** 9 Jan · **Depends on:** P87
1. Port `tools/specimen-render/scene.html` into R3F (`src/three/hero/HeroSpecimen.tsx`) **1:1**: material values, inner warm point light, the lab-table ground (a CanvasTexture with grid + contours, drawn with token colours), bubbles, dust, key/rim/fill lights, camera `[3.0, 1.25, 4.4]` fov 28. Open the poster and the canvas side by side and match them. Record a screenshot diff in progress (`scripts/poster-diff.ts`, pixelmatch < 8% at 800 px wide).
2. Size: the canvas region is 1,120 × 840 px at 1440 wide (≈60%), anchored right of the lead block. The DOM HUD, tags and leader lines are positioned from projected anchors (root tip, band top, block corner), recomputed on resize.
3. **Scanner**: a plane with an additive lime shader material (opacity 0.12 light / 0.2 dark) and a 1 px lime edge line, swept along local x every 6 s (1.8 s pass, `--ease-in-out`). At 25/50/75/100% of each pass, the next readout scrambles in. The HUD counter goes `SCAN n / 5`, then loops.
4. **Lens**: an offscreen render of the same scene with transmission ↑ and attenuation ↓ (a clear root), sampled in a circular mask at ×1.8 magnification around the pointer (fragment shader on a fullscreen quad). Rim 1.5 px lime + 7 px halo (DOM ring over the canvas for crispness). Pointer lerp 0.14. On touch it rests on the root and follows a drag. Reduced motion: static at the root.
5. Pointer tilt ±5°/±3° (lerp 0.08) + idle drift 0.04 rad/s.
6. Loader + **opening** (spec §2 and §3b, v1.4): real progress, 90% cap, 2.5 s force, scramble to READY. Then no slide-up: the camera starts inside the block (macro on the root, frost + 2 px chromatic split as a postprocessing pass whose strength is a uniform) and dollies out to the hero framing over 1800 ms; frost/CA go to 0 as it crosses the surface; the loader counter becomes a HUD readout. Any input skips to the end in 200 ms. Once per session (`sessionStorage hp.opened`). Poster fallback: frosted macro poster → hero poster cross-fade. Then handwriting draws and the lead fades in.
7. Scroll exit: a dolly into the block until the root fills the frame. This hands over to scene 01 in P89.
8. Theme switch: rebuild the ground texture with the new tokens and swap the posters; no reload.
{{EMBED:screen:01-landing.md}}
**Acceptance:** poster-diff < 8%; ≥ 55 fps on a mid laptop with the lens active; LCP stays the poster.
**Commit:** `feat(three): hero specimen with scanner sweep and cursor lens [screen 01 §3]`

### P89 · Story viewport: 7 scenes, scroll camera, dissolve, scramble, sound
**When:** 10 Jan · **Depends on:** P88
1. GSAP ScrollTrigger pins the StoryViewport (~700vh); Lenis drives smooth scroll (`lerp 0.09`), synced with ScrollTrigger via `lenis.on('scroll', ScrollTrigger.update)` and `gsap.ticker`.
2. One master timeline with 7 labelled segments. Each segment animates: the camera (position/target), object morphs (blocks → fused → particles → jars → scan ring → top-down map), stats panel values (NumberRoll / Scramble), the scene rail, and the CA spike + ResinDissolve at boundaries.
3. Scene 03 particles: 8,000 (desktop) / 2,500 (mobile) `Points` with a custom shader for the heap settle; scene 06 draws the recall path as a `Line2` with a dashed animated material in saffron.
4. Dwell egg on 05: after 6 s with no scroll/pointer, 40 pollen sprites drift; the caption fades in; any input clears it.
5. Sound (opt-in): `lib/sound.ts` lazy-loads Tone.js on the first toggle; ambient pad + glass tick per scene + resin crack on dissolve, at the levels in design system §8.6; the toggle state is in `hp.sound`.
6. Scene cuts (spec §3b): one `TransitionPass` (displacement ±12 px from noise, chromatic split ≤ 3 px, frost that crystallises from the edges) whose `progress` uniform is scrubbed by ScrollTrigger over the 500 ms-equivalent band around each cut, so it reverses on scroll up.
7. Reduced motion / Lite: no pin; each scene renders its poster in the viewport with the DOM claim.
**Acceptance:** scrolling the 7 scenes holds ≥ 50 fps on a mid laptop; no layout shift (CLS < 0.05).
**Commit:** `feat(three): pinned story viewport with seven scenes, dissolves, sound [screen 01 §5]`

### P90 · Footer particle stage + `#debug` panel
**When:** 11 Jan morning · **Depends on:** P87
1. 60k / 15k GPU points; target shapes (root, mortar & pestle, leaf, flask, resin block) sampled with `MeshSurfaceSampler` from procedural geometries; morph over 900 ms `--ease-in-out` on link hover/focus (keyboard too); colour by velocity (muted → lime → saffron), additive blending.
2. **Closing loop + sandbox exit** (spec §3b): after the last link the particles re-form into the resin block; scrolling past the end dollies into it and, under a frost cut, resets scroll to 0 in the hero state (Lenis `scrollTo(0,{immediate:true})`), with the one-time hint `↑ again · press Home to stop`. Off for Lite, reduced motion and after any keyboard navigation. "Enter sandbox →" / "Story mode": specimen → ~12k surface-sampled particles → planet (900 ms), then route under MI-19; reverse on return.
3. `/#debug` → lil-gui: theme, DPR, particle count, bloom/CA/noise, pause, show posters; tree-shaken out unless the hash is present (dynamic import).
**Commit:** `feat(three): footer particle morphs and debug panel [screen 01 §10]`

### P91 · Sandbox: tiny planet, Story mode, Free roam, achievements
**When:** 11 Jan · **Depends on:** P48, P85, P87 · **Artboard:** `Sandbox` (interactive: modes + 9 stops)
1. `(marketing)/sandbox/page.tsx`: mode tabs (URL `?mode=`), HUD viewport, stop rail, right panel. Everything renders as DOM + poster first (from the artboard layout), then the planet canvas layers in.
2. Planet scene (`src/three/planet/`): exactly as spec §2. Stations are low-poly primitives with token colours. The courier follows a `CatmullRomCurve3` great-circle path with arc-length parameterisation; walking takes 1.8 s between stops (`--ease-in-out`), with a bob of 0.01. The bumpable letters use simple angular impulse + damping 0.92 (no physics lib here).
3. Story mode: `features/story/` with the 9 stops from the spec table **verbatim**. StoryBubble is anchored via drei `<Html>` to the station (or fixed positions in poster mode). The task CTA calls `sandbox.switchUser(role)` and routes to the deep link with `?tour=<stop>` (P85 handoff). Progress comes from `sandbox.storyProgress`. Completing a task (detected on return) plays the courier walk + 12 resin specks.
4. Free roam: signposts (DOM tags projected from station positions), the role card, AchievementsBoard (localStorage `hp.ach`), achievement toasts; triggers as in the design system component (some fire from app events via the command bus).
5. Reset dialog + rate-limit countdown; cold-start banner; Lite/reduced-motion posters.
6. Spec §4b/§4c (v1.4): follow camera + drag-to-look, positional station ambience (opt-in), courier respawn, cryptic achievements + completion time, the cookie jar (`site_counters` row, `POST /api/public/counters/cookie`, rate-limited 1/s per IP), and the daily Story leaderboard (`story_runs`, `POST /api/public/story-runs` only when all 9 stops were completed in this browser session; server checks the elapsed time is ≥ 90 s to reject junk; `GET` returns today's top 10).
{{EMBED:screen:02-sandbox.md}}
{{EMBED:ds:### 9.21 Walkthrough components}}
**Acceptance:** Playwright `story.spec.ts`: Story mode stop 1 → do it in the app → return → stop 2 is current; cookie jar increments the counter once per click; leaderboard rejects a run under 90 s.
**Commit:** `feat(web): sandbox planet with story mode, free roam and achievements [screen 02]`

### P92 · Public 404 physics tray
**When:** 12 Jan morning · **Depends on:** P87
1. Install `@react-three/rapier` (lazy, only on `not-found`).
2. Scene: a tray (static cuboid) on `frost`; extruded "4", "0", "4" (Unbounded via `TextGeometry` with a converted typeface JSON generated at build time with `facetype.js`-style conversion, committed under `src/three/fonts/unbounded-800.json`, subset to the digits) and 4 resin blocks as dynamic bodies; drag with pointer constraints; throw with release velocity.
3. Achievement "Gravity checks out" when all three digits leave the tray bounds.
4. Copy and buttons from screen 31; reduced motion → a static arrangement.
**Commit:** `feat(web): public 404 physics tray [screen 31]`
