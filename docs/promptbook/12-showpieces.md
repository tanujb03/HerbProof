<!-- GENERATED from docs/promptbook/src/12-showpieces.md by tools/build-promptbook.py. Do not edit. -->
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

> **Inlined design-system section — 9.21 Walkthrough components**

##### 9.21 Walkthrough components
- **StoryBubble** (Messenger): avatar disc 32px with the character initial, name in mono 11, bubble `bg-card` + `border`, radius 10 10 10 2, 14px text, max 320px, a task line with a lime check when done. Appears above a planet station or anchored to an app element.
- **TourCoachMark** (in-app): 320px card anchored by a 1px `hud` leader line to a highlighted element (2px `lime` ring + dimmed rest at `overlay`). Header "STEP 3 / 9 · FOLLOW THE LOT" mono 11, title 14/600, Kalam hint line, buttons Back / Next (Next disabled until the real action fires), "Skip tour".
- **HudFrame** (Igloo): wraps any scene or hero. 16px corner brackets 1.5px `hud`, crosshair 12px, top-left scene index, top-right coordinates, bottom-left object name, bottom-right scale bar (`0 ─── 10 cm`).
- **AchievementsBoard** (Bruno): 4×2 grid of 120px tiles, locked = dashed `border` + `fg-faint` glyph, unlocked = `lime` fill with ink glyph and name.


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

> **Inlined screen spec — `docs/design/screens/01-landing.md`** (verification copy lives in the repo and on the canvas)

#### 01 · Landing — `/`  (v1.1, after the "looks AI-made" review)

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Main.dc.html` (theme tweak: light / dark). This file is the behaviour spec. Prompts embed both; use them for verification only.

| Field | Value |
|---|---|
| Theme | **light (paper) by default**, dark (night lab) via toggle / `prefers-color-scheme`; never a flat black page |
| Roles | Public |
| Influences | Lando (type the specimen cuts through, handwriting, lime marquee, loader, LIVE LOT) · Igloo (instrument viewport, scene camera, scramble readouts, dissolve, particle footer, sound) · Oryzo (tech specs, compare table, footnotes, "One more thing", the Paper) · Messenger + Bruno (the "Walk the story" entry into Story mode / Free roam) |
| Data | `GET /api/public/live-lot` (poll 30 s) · `GET /api/health` (warm-up ping) · build-time `evals/reports/latest.json` |
| Tech | Next.js RSC page + client islands; one fixed R3F `<Canvas>` for hero + story; GSAP ScrollTrigger; Lenis; Tone.js lazy |
| Perf | LCP = hero poster AVIF (≤ 120 KB, one per theme). 3D chunk after `requestIdleCallback`. Lighthouse Perf ≥ 80, A11y ≥ 95 |

##### 0. Surface rules (apply to every section)
- Canvas = `paper` (#F1EFE8 light / #14160F dark) + 24 px grid in `divider` at ~4.5% + contour lines (`contour`) + film grain (noise 3.5% light, 6% dark). A single flat full-bleed colour is a bug.
- Exactly two olive/night bands on the page: the Copilot section and the footer (`olive` #2D3126 light, #0F110B dark). One lime marquee.
- Theme toggle in the top bar (`LIGHT · SWITCH TO DARK`), mono 11, pill outline; saves `hp.theme`.

##### 1. Page order
```
[Loader "Proofing…"]           first visit per session
Top bar                         logo · IN THE FIELD · IN THE LAB · theme toggle · Enter sandbox →
§2 Hero                         860 px · Lando collision type + specimen in an Igloo HUD + Kalam notes
§3 Lime marquee                 44 px · footnoted stats
§4 Story viewport               Igloo instrument frame, 7 scenes driven by scroll (pinned ~700vh)
§5 Tech specs + Compare         Oryzo product-page parody
§6 One more thing → Copilot     olive band, keynote beat, orb, scripted demo
§7 Walk the story               Messenger/Bruno entry: Story mode · Free roam
§8 The Paper                    journal page, footnotes, BibTeX
§9 Footer                       olive band, particle stage
```

##### 2. Loader — "Proofing…"
Full-screen `paper` with grid. Centre: Instrument Serif italic 48 px "Proofing…", mono 11 counter `000→100`, 240 × 2 px bar (track `divider`, fill `#9DBF00` on light / lime on dark). Real progress (fonts, poster, 3D chunk); capped at 90% until 3D is ready, forced complete at 2.5 s. Exit: counter scrambles to `READY`, overlay slides up 1200 ms `--ease-in-out`. Reduced motion: 120 ms fade.

##### 3. Hero: the specimen (Lando × Igloo), v1.3
The hero is **one rendered object**: a resin block about 1,120 px wide (≈ 60% of the viewport), holding a procedural ashwagandha root. Everything else orbits it.
- **The object.** It's the real-time R3F version of `tools/specimen-render/scene.html`:
  - physical resin (transmission 1, IOR 1.5, attenuation amber, clearcoat, slight dispersion);
  - an inner warm point light, so the block glows from inside;
  - a lab-table ground with a grid + contour lines that **refract through the block**;
  - bubbles and dust in the resin;
  - a key light plus a lime rim light.
  The posters `public/posters/hero-{light,dark}.webp` are renders of that scene and are the LCP image; the live canvas must match them. On load, the canvas fades in over the poster with no layout change.
- **The scanner** (signature move): a thin lime light-sheet sweeps through the block along x every 6 s (1.8 s per pass, `--ease-in-out`, opacity 0.12 light / 0.2 dark, with its edge as a 1 px lime line). At four points it leaves readouts that scramble in: `SCANNER · Pb 14.2 ppm · demo` (top), `LOT-2026-000123 · 120.000 kg` (right, leader to the root tip), `Withania somnifera · root` (left, leader to the block corner). The HUD label `SPECIMEN 001 · SCAN n / 5` counts passes.
- **The lens** (replaces the metaball blobs): a 210 px circle that follows the cursor (lerp 0.14). It has a 1.5 px lime rim and a 7 px soft lime halo, and shows the root **magnified ×1.8 and clear** (transmission up, attenuation down inside the lens; implemented as a second render target sampled in a circular mask). Its tag reads `LENS · ROOT THROUGH RESIN · ×1.8`. Touch: the lens rests on the root and follows a drag. Reduced motion: a static lens over the root.
- **Pointer tilt**: ±5° yaw, ±3° pitch, lerp 0.08; idle yaw drift 0.04 rad/s.
- **Collision type**: "HERB" (left 24, top 24) behind the block; "PROOF" (left ~420, top ~600) in front of the block's lower third. Unbounded 800 at `clamp(120px, 21vw, 300px)`, leading .82. A visually hidden `<h1>HerbProof</h1>` for screen readers.
- **HUD**: four 16 px corner brackets framing the block (`hud` colour), `N 20.00° · E 73.79°` top-right.
- **Handwriting** (Kalam, `hand-ink`): "अश्वगंधा · 3rd-year root / Nashik, wild-collected ↙" (right of the block, −4°) and "every gram, sealed in resin →" (left, +3°). Both draw in after the loader.
- **Lead block** (left, under HERB): kicker, the 19 px lead, accent "Walk the story →" + secondary "Create a workspace".
- **LIVE LOT** bottom-left; bottom-right "MOVE THE LENS · SCROLL TO TRACE THE ROOT ↓ · SOUND: OFF".
- **Scroll exit**: as the story begins, the camera dollies into the block until the root fills the screen. That is the transition into scene 01 (no cut).

##### 3b. Opening, closing and scene transitions (Igloo, v1.4)
Igloo's intro is a real-time in-engine camera move (not a video) that flows straight into the page; its scroll is an endless loop (igloo → ice blocks → portal → particles → igloo); transitions mix chromatic aberration, a "tech" displacement and frost. HerbProof copies the structure with its own objects:
- **Opening (replaces the loader's slide-up exit).** At `READY` the loader does not slide away: the R3F camera starts *inside* the resin block (macro on the root fibres, heavy frost, 2 px chromatic split, the loader counter still visible as a HUD readout), then dollies back through the resin surface over 1800 ms `--ease-in-out`. Frost and aberration fall to 0 as the camera exits the block; the paper grid, HERB/PROOF and the HUD tags settle into the hero framing (the §2 hero choreography continues from step 2). Any input (scroll, key, click) jumps to the end state in 200 ms. Once per session; the second visit gets the hero directly. Poster fallback: 400 ms cross-fade from a frosted macro poster to the hero poster.
- **Scene transitions in the story viewport.** Between scenes: 500 ms of displacement (noise UV offset ±12 px) + chromatic split (max 3 px) + a frost overlay that crystallises from the edges, peaking at the cut and clearing on the new scene. Driven by scroll progress, so it reverses on scroll up.
- **Into the sandbox ("Enter sandbox →" or "Story mode").** The specimen breaks into ~12k resin particles (positions sampled from the block's surface) that swirl once and re-form as the tiny planet (900 ms), then the route changes under a resin wipe (MI-19). Reverse on "← Back to site".
- **Closing loop.** At the bottom of the footer the particle stage re-forms into the resin block; continued scrolling past the end scrolls *into* the block, and the page loops seamlessly to the top in the hero state (scroll position is reset under a frost cut). A mono hint "↑ again · press Home to stop" appears once. Disabled in Lite mode, under reduced motion and when the user has used keyboard navigation (then the footer ends normally).
- Sound (opt-in): frost crackle on cuts, a low "whoomp" when the camera leaves the block, a glass tick when the loop closes.

##### 4. Lime marquee (Lando)
44 px, `lime` bg, ink text, mono 13 uppercase, 40 px/s, pauses on hover, static under reduced motion. Items with superscript footnotes (resolved in §8): "85% wild-sourced¹ · 21% of market raw drugs adulterated² · 1 in 5 products with Pb / Hg / As³ · Every export batch heavy-metal tested⁴ · 0 blockchains used".

##### 5. Story viewport (Igloo, moment 3)
- Section title: Instrument Serif italic 72 px "Where does a medicine begin?" + right-aligned mono note.
- **One instrument viewport** (full content width, 620 px tall, `frost` glass + grid), pinned while 7 scenes scroll through it. HUD: four 16 px brackets, scene index top-left `SCENE 03 / 07 · PROCESS`, context top-right `MILL · NASHIK · 11 DEC 2026 · 15:30`, crosshair at the object, stats panel right (`bg-card` card with mono readouts bound to the scene).
- Claim block inside the viewport, top-left: kicker mono 11 (`03 · PROCESS`, #5E7A00 light / lime dark), claim Unbounded 800 72 px, body 18 px muted.
- **Scene rail** at the viewport bottom: 7 equal columns, each a 2 px top rule + mono label (`01 FIELD … 07 ASK`); past = `fg`, current = lime-dark #9DBF00, future = `border`. Clicking a label scrolls to that scene.
- Scenes (claims verbatim):

| # | Claim | Body | 3D | Stats panel |
|---|---|---|---|---|
| 01 Field | It starts in a forest. | 85% of the herbs in Ayurvedic medicine are collected from the wild, usually by women whose names never reach the label. HerbProof records them first. | 3 resin blocks land on a contour ground | `COLLECTOR A 120.000 · B 100.000 · C 80.000 kg` |
| 02 Merge | Mixed. Still accounted for. | When lots are combined, every contribution is kept. Nothing is averaged away. | blocks fuse; roots stay visible | `AGG-01 · Σ 120 + 100 + 80 = 300 ✓` |
| 03 Process | Every gram goes somewhere. | Cleaned and ground, 300 kg became 285 kg of powder. The other 15 kg is recorded, not rounded. | block dissolves into a powder heap | MassBalance strip `IN 300 · OUT 285 + LOSS 15 · BALANCED`, losses foreign matter 12 · moisture 3 |
| 04 Split | Two jars. One history. | Split for two manufacturers. Both jars remember where every gram came from. | heap pours into jars X and Y | `PWD-01A 185 → MFR X · PWD-01B 100 → MFR Y` |
| 05 Lab | Test the lot, not the name. | A sample from jar X goes to the lab. Results are signed by someone who didn't enter them. Lead comes back high. | instrument ring scans jar X | `Pb 14.2 ppm (bad)`, `Cd ✓`, `As ✓`, `MICROBIAL · MISSING`, `SIGNED ≠ SUBMITTED` |
| 06 Recall | One click. Every sister lot. | Jar Y never failed a test. It came from the same forest. HerbProof finds it, and tells its owner, without touching their records. | top-down contour map, saffron path X → A,B,C → Y | `IMPACT · 6 LOTS · 2 ORGS` |
| 07 Ask | And you can just ask. | (transition into §6) | particles drift out | — |

- Scene change: resin dissolve 700 ms + CA ramp to 0.004 + glass tick (if sound on); HUD labels scramble.
- Dwell egg on 05: after 6 s idle, pollen drifts; caption "*Withania somnifera* pollen. Not a contaminant. We checked."
- Mobile: viewport 70vh, claim above it; particles 2,500; crossfade instead of dissolve. Reduced motion / Lite: static AVIF per scene, no pinning.

##### 6. Tech specs + Compare (Oryzo)
- Title Unbounded 800 64 px "Tech specs" + Instrument Serif italic 24 px muted "It's a ledger for roots. We took it very seriously."
- 3 × 2 spec grid, hairline `border` rules (top and between, not boxed cards): big value Unbounded 800 72 px + mono 11 caption: `1 g` Resolution. Integer grams, no floats, ever. · `15` Invariants, each with a test that fails loudly. · `2` Keys to sign a result. Submitter ≠ signer. · `3` Languages, spoken. English, हिन्दी, मराठी. · `1` Click from a failed test to every sister lot. · `₹0` Running cost. Free tiers, honestly labelled.
- Compare table (no fills, hairline rows), columns HerbProof / Spreadsheet / Blockchain ledger (the last two in `fg-muted`). Rows exactly as on the canvas (5 rows). Honest tone: no ✗ icons, words only.

##### 7. One more thing → Copilot (olive band)
Serif italic 64 px "One more thing." → orb 172 px with the conic activation ring (lime → resin → saffron) and a 48 px glow → Unbounded 88 px "The Copilot." → muted 19 px subtitle → scripted demo panel (the real panel component, light card on the olive band): Devanagari user bubble, ConfirmCard readback (`120 kg · एक सौ बीस किलो`, material, site), Edit / Confirm; then receipt, then the RESERVED refusal (script in `30-copilot-panel.md`, states 4–6). Humour line serif italic 28 px: "It will not sign your lab results. We asked it nicely. It still won't." Feature readouts row (SAME PERMISSIONS AS YOU · CONFIRM BEFORE EVERY WRITE · EVAL-TESTED{ · 100% SAFETY CASES if the report says so}).

##### 8. Walk the story (Messenger + Bruno)
Left: kicker "Don't read about it. Walk it.", Unbounded 64 px "Follow one lot from forest to recall.", lead, buttons accent "Story mode · 9 stops · ~6 min →" (/sandbox?mode=story) and secondary "Free roam · 8 achievements" (/sandbox?mode=roam). Right: the tiny planet (poster or live), dashed lime courier route between 4 station pins, courier capsule, two StoryBubbles (Sunil: "Three bags in. Merge them, then grind." + Kalam "every gram counts"; Farah in bad-fg name line: "Our jar never failed. Why is it flagged?").

##### 9. The Paper
Centred 760 px column on `paper`: Instrument Serif 52 px title "*HerbProof-1:* Mass-conserving lineage with permission-parity agents", mono byline, 120-word abstract (P96), Table 1 R1–R15, Table 2 evals from JSON, Figure 1 lineage SVG, BibTeX block with Copy, then the numbered footnotes ¹–⁴ (NMPB 2017; BMC CAM 2016; Saper et al., JAMA 2004; AYUSH export order 2005) that the marquee and specs reference.

##### 10. Footer (olive band, Igloo particles)
Links Unbounded 600 40 px (Sandbox, GitHub, The Paper, Docs); particle stage right (60k / 15k points, ring ellipse in `border`), shape morphs per hovered link (root → mortar, leaf, flask, resin block), colour by velocity (muted → lime → saffron). Bottom mono row: © line, LITE MODE, SOUND, Credits; `/#debug` lil-gui.

##### 11. Accessibility
Visually hidden `<h1>`; every claim/readout in DOM; canvases `aria-hidden`; skip link to `#story`; Copilot demo transcript disclosure; both themes meet AA (check muted text on paper and on frost).

##### Verification checklist
- [ ] Paper canvas with grid + contours + grain in light; night-lab (#14160F family) in dark; theme toggle persists `hp.theme`; no flat black/near-black page fill anywhere.
- [ ] Hero: the rendered specimen (matches `public/posters/hero-*.webp`) at ≈60% width; scanner sweep with scrambled readouts; cursor lens magnifying the root; HERB behind / PROOF in front; HUD; Kalam notes; LIVE LOT; dolly-in exit into scene 01.
- [ ] Lime marquee with superscript footnotes resolving in §9.
- [ ] Story: one pinned instrument viewport, 7 scenes, scene rail, stats panel per scene, claims verbatim, dissolve + scramble on change, pollen egg.
- [ ] Tech specs 3 × 2 + 5-row compare table, words not icons.
- [ ] Copilot keynote beat with ring orb + scripted demo + humour line.
- [ ] Walk-the-story section links to Story mode and Free roam.
- [ ] Paper with BibTeX + footnotes; footer particle morphs; reduced-motion posters; Lighthouse Perf ≥ 80, A11y ≥ 95.

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

Choreography on load (after the loader exits, `--dur-6`):
1. 0 ms — specimen fades from 0 → 1 with a 12 px rise and the scanner band starts its first sweep.
2. 200 ms — HERB (behind) slides in from x −40 px; PROOF (front) from +40 px (700 ms `--ease-out`), creating the collision moment.
3. 500 ms — HUD tags draw their leader lines (MI-28) one by one, 120 ms apart; each label scrambles in (MI-01).
4. 900 ms — subline focuses in (MI-03); CTAs fade up; the lime marquee starts (40 px/s, pauses on hover).
- Cursor: the magnifier lens (MI-29) over the specimen; CTAs magnetic (MI-05) with arrow nudge (MI-06); links MI-04.
- Scroll: scenes pin with ScrollTrigger; transitions between scenes use the resin dissolve + 1 px chromatic split (Igloo); "One more thing" fades to ink first (Oryzo film cut, 400 ms black hold).
- Scene 05 dwell easter egg (MI-31). Sound opt-in toggle top-right, sound map §5.4.
- Reduced motion: posters, no pin, no lens, no marquee movement.


> **Inlined design-system section — 2.7 Signature devices**

##### 2.7 Signature devices (what each reference contributes, so it is visible on every showcase screen)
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

> **Inlined design-system section — 8. 3D language (shared by moments 2, 3, 4, 7)**

#### 8. 3D language (shared by moments 2, 3, 4, 7)

##### 8.1 Renderer
- `@react-three/fiber` + `@react-three/drei` + `@react-three/postprocessing`. Default WebGL2. WebGPU is out of scope for v1.0.
- `dpr={[1, isMobile ? 1.5 : 2]}`, `gl={{ antialias:false, powerPreference:"high-performance", alpha:false }}` with SMAA from postprocessing.
- Tone mapping `ACESFilmic`, exposure 1.0, `outputColorSpace = SRGB`.
- Pause rendering (`frameloop="demand"` + `invalidate`) when the canvas is off-screen (IntersectionObserver) or the tab is hidden.
- Feature detection: if WebGL2 is not available, or `navigator.hardwareConcurrency <= 4 && deviceMemory <= 4`, show the poster image. A **"Lite mode" toggle** in the footer lets users force posters.

##### 8.2 Resin material (the brand material)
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

##### 8.3 Post-processing
- Bloom: `luminanceThreshold .85, intensity .55, mipmapBlur`.
- ChromaticAberration: idle offset `[0.0012, 0.0012]`. It animates to `[0.004, 0.004]` during scene transitions for 700 ms (Igloo I-7).
- Noise: opacity .035 (film grain, both themes).
- Vignette: offset .3, darkness .55.

##### 8.4 Resin dissolve (scene-transition shader)
- A screen-space fullscreen pass that mixes scene A → B with `step(noise(uv*3.0 + t), progress)`. The edge band is 0.04 wide, coloured `#E8A33D` and multiplied ×2.5 for glow. Duration 700 ms `--ease-in-out`.

##### 8.5 Readouts in 3D (Igloo I-3)
- Readouts are **DOM elements positioned with drei `<Html>`** (not canvas text). This keeps accessibility and lets the scramble component work.
- Each one has an SVG leader line 1 px `#F4F3F0` at 60% (dark) from the anchor point to a label, offset 48–96 px diagonally. The label is mono 11 px uppercase, 2 px radius, padding 4/6, with a background `rgba(17,17,18,.72)` + `backdrop-filter: blur(6px)`.

##### 8.6 Sound (opt-in, Igloo I-6)
- `Tone.js`, generated in the browser (no audio files):
  - an ambient pad (2 detuned sine oscillators at 110/165 Hz through a lowpass at 900 Hz, −22 dB);
  - a soft "glass tick" on each scroll stop (a `MetalSynth` short envelope, −28 dB);
  - a resin-crack noise burst on dissolve (−26 dB).
- The toggle reads `SOUND: OFF` / `SOUND: ON` (mono 11 px). Its state is saved in localStorage key `hp.sound`. Audio starts only on a user gesture.

---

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

> **Inlined screen spec — `docs/design/screens/01-landing.md`** (verification copy lives in the repo and on the canvas)

#### 01 · Landing — `/`  (v1.1, after the "looks AI-made" review)

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Main.dc.html` (theme tweak: light / dark). This file is the behaviour spec. Prompts embed both; use them for verification only.

| Field | Value |
|---|---|
| Theme | **light (paper) by default**, dark (night lab) via toggle / `prefers-color-scheme`; never a flat black page |
| Roles | Public |
| Influences | Lando (type the specimen cuts through, handwriting, lime marquee, loader, LIVE LOT) · Igloo (instrument viewport, scene camera, scramble readouts, dissolve, particle footer, sound) · Oryzo (tech specs, compare table, footnotes, "One more thing", the Paper) · Messenger + Bruno (the "Walk the story" entry into Story mode / Free roam) |
| Data | `GET /api/public/live-lot` (poll 30 s) · `GET /api/health` (warm-up ping) · build-time `evals/reports/latest.json` |
| Tech | Next.js RSC page + client islands; one fixed R3F `<Canvas>` for hero + story; GSAP ScrollTrigger; Lenis; Tone.js lazy |
| Perf | LCP = hero poster AVIF (≤ 120 KB, one per theme). 3D chunk after `requestIdleCallback`. Lighthouse Perf ≥ 80, A11y ≥ 95 |

##### 0. Surface rules (apply to every section)
- Canvas = `paper` (#F1EFE8 light / #14160F dark) + 24 px grid in `divider` at ~4.5% + contour lines (`contour`) + film grain (noise 3.5% light, 6% dark). A single flat full-bleed colour is a bug.
- Exactly two olive/night bands on the page: the Copilot section and the footer (`olive` #2D3126 light, #0F110B dark). One lime marquee.
- Theme toggle in the top bar (`LIGHT · SWITCH TO DARK`), mono 11, pill outline; saves `hp.theme`.

##### 1. Page order
```
[Loader "Proofing…"]           first visit per session
Top bar                         logo · IN THE FIELD · IN THE LAB · theme toggle · Enter sandbox →
§2 Hero                         860 px · Lando collision type + specimen in an Igloo HUD + Kalam notes
§3 Lime marquee                 44 px · footnoted stats
§4 Story viewport               Igloo instrument frame, 7 scenes driven by scroll (pinned ~700vh)
§5 Tech specs + Compare         Oryzo product-page parody
§6 One more thing → Copilot     olive band, keynote beat, orb, scripted demo
§7 Walk the story               Messenger/Bruno entry: Story mode · Free roam
§8 The Paper                    journal page, footnotes, BibTeX
§9 Footer                       olive band, particle stage
```

##### 2. Loader — "Proofing…"
Full-screen `paper` with grid. Centre: Instrument Serif italic 48 px "Proofing…", mono 11 counter `000→100`, 240 × 2 px bar (track `divider`, fill `#9DBF00` on light / lime on dark). Real progress (fonts, poster, 3D chunk); capped at 90% until 3D is ready, forced complete at 2.5 s. Exit: counter scrambles to `READY`, overlay slides up 1200 ms `--ease-in-out`. Reduced motion: 120 ms fade.

##### 3. Hero: the specimen (Lando × Igloo), v1.3
The hero is **one rendered object**: a resin block about 1,120 px wide (≈ 60% of the viewport), holding a procedural ashwagandha root. Everything else orbits it.
- **The object.** It's the real-time R3F version of `tools/specimen-render/scene.html`:
  - physical resin (transmission 1, IOR 1.5, attenuation amber, clearcoat, slight dispersion);
  - an inner warm point light, so the block glows from inside;
  - a lab-table ground with a grid + contour lines that **refract through the block**;
  - bubbles and dust in the resin;
  - a key light plus a lime rim light.
  The posters `public/posters/hero-{light,dark}.webp` are renders of that scene and are the LCP image; the live canvas must match them. On load, the canvas fades in over the poster with no layout change.
- **The scanner** (signature move): a thin lime light-sheet sweeps through the block along x every 6 s (1.8 s per pass, `--ease-in-out`, opacity 0.12 light / 0.2 dark, with its edge as a 1 px lime line). At four points it leaves readouts that scramble in: `SCANNER · Pb 14.2 ppm · demo` (top), `LOT-2026-000123 · 120.000 kg` (right, leader to the root tip), `Withania somnifera · root` (left, leader to the block corner). The HUD label `SPECIMEN 001 · SCAN n / 5` counts passes.
- **The lens** (replaces the metaball blobs): a 210 px circle that follows the cursor (lerp 0.14). It has a 1.5 px lime rim and a 7 px soft lime halo, and shows the root **magnified ×1.8 and clear** (transmission up, attenuation down inside the lens; implemented as a second render target sampled in a circular mask). Its tag reads `LENS · ROOT THROUGH RESIN · ×1.8`. Touch: the lens rests on the root and follows a drag. Reduced motion: a static lens over the root.
- **Pointer tilt**: ±5° yaw, ±3° pitch, lerp 0.08; idle yaw drift 0.04 rad/s.
- **Collision type**: "HERB" (left 24, top 24) behind the block; "PROOF" (left ~420, top ~600) in front of the block's lower third. Unbounded 800 at `clamp(120px, 21vw, 300px)`, leading .82. A visually hidden `<h1>HerbProof</h1>` for screen readers.
- **HUD**: four 16 px corner brackets framing the block (`hud` colour), `N 20.00° · E 73.79°` top-right.
- **Handwriting** (Kalam, `hand-ink`): "अश्वगंधा · 3rd-year root / Nashik, wild-collected ↙" (right of the block, −4°) and "every gram, sealed in resin →" (left, +3°). Both draw in after the loader.
- **Lead block** (left, under HERB): kicker, the 19 px lead, accent "Walk the story →" + secondary "Create a workspace".
- **LIVE LOT** bottom-left; bottom-right "MOVE THE LENS · SCROLL TO TRACE THE ROOT ↓ · SOUND: OFF".
- **Scroll exit**: as the story begins, the camera dollies into the block until the root fills the screen. That is the transition into scene 01 (no cut).

##### 3b. Opening, closing and scene transitions (Igloo, v1.4)
Igloo's intro is a real-time in-engine camera move (not a video) that flows straight into the page; its scroll is an endless loop (igloo → ice blocks → portal → particles → igloo); transitions mix chromatic aberration, a "tech" displacement and frost. HerbProof copies the structure with its own objects:
- **Opening (replaces the loader's slide-up exit).** At `READY` the loader does not slide away: the R3F camera starts *inside* the resin block (macro on the root fibres, heavy frost, 2 px chromatic split, the loader counter still visible as a HUD readout), then dollies back through the resin surface over 1800 ms `--ease-in-out`. Frost and aberration fall to 0 as the camera exits the block; the paper grid, HERB/PROOF and the HUD tags settle into the hero framing (the §2 hero choreography continues from step 2). Any input (scroll, key, click) jumps to the end state in 200 ms. Once per session; the second visit gets the hero directly. Poster fallback: 400 ms cross-fade from a frosted macro poster to the hero poster.
- **Scene transitions in the story viewport.** Between scenes: 500 ms of displacement (noise UV offset ±12 px) + chromatic split (max 3 px) + a frost overlay that crystallises from the edges, peaking at the cut and clearing on the new scene. Driven by scroll progress, so it reverses on scroll up.
- **Into the sandbox ("Enter sandbox →" or "Story mode").** The specimen breaks into ~12k resin particles (positions sampled from the block's surface) that swirl once and re-form as the tiny planet (900 ms), then the route changes under a resin wipe (MI-19). Reverse on "← Back to site".
- **Closing loop.** At the bottom of the footer the particle stage re-forms into the resin block; continued scrolling past the end scrolls *into* the block, and the page loops seamlessly to the top in the hero state (scroll position is reset under a frost cut). A mono hint "↑ again · press Home to stop" appears once. Disabled in Lite mode, under reduced motion and when the user has used keyboard navigation (then the footer ends normally).
- Sound (opt-in): frost crackle on cuts, a low "whoomp" when the camera leaves the block, a glass tick when the loop closes.

##### 4. Lime marquee (Lando)
44 px, `lime` bg, ink text, mono 13 uppercase, 40 px/s, pauses on hover, static under reduced motion. Items with superscript footnotes (resolved in §8): "85% wild-sourced¹ · 21% of market raw drugs adulterated² · 1 in 5 products with Pb / Hg / As³ · Every export batch heavy-metal tested⁴ · 0 blockchains used".

##### 5. Story viewport (Igloo, moment 3)
- Section title: Instrument Serif italic 72 px "Where does a medicine begin?" + right-aligned mono note.
- **One instrument viewport** (full content width, 620 px tall, `frost` glass + grid), pinned while 7 scenes scroll through it. HUD: four 16 px brackets, scene index top-left `SCENE 03 / 07 · PROCESS`, context top-right `MILL · NASHIK · 11 DEC 2026 · 15:30`, crosshair at the object, stats panel right (`bg-card` card with mono readouts bound to the scene).
- Claim block inside the viewport, top-left: kicker mono 11 (`03 · PROCESS`, #5E7A00 light / lime dark), claim Unbounded 800 72 px, body 18 px muted.
- **Scene rail** at the viewport bottom: 7 equal columns, each a 2 px top rule + mono label (`01 FIELD … 07 ASK`); past = `fg`, current = lime-dark #9DBF00, future = `border`. Clicking a label scrolls to that scene.
- Scenes (claims verbatim):

| # | Claim | Body | 3D | Stats panel |
|---|---|---|---|---|
| 01 Field | It starts in a forest. | 85% of the herbs in Ayurvedic medicine are collected from the wild, usually by women whose names never reach the label. HerbProof records them first. | 3 resin blocks land on a contour ground | `COLLECTOR A 120.000 · B 100.000 · C 80.000 kg` |
| 02 Merge | Mixed. Still accounted for. | When lots are combined, every contribution is kept. Nothing is averaged away. | blocks fuse; roots stay visible | `AGG-01 · Σ 120 + 100 + 80 = 300 ✓` |
| 03 Process | Every gram goes somewhere. | Cleaned and ground, 300 kg became 285 kg of powder. The other 15 kg is recorded, not rounded. | block dissolves into a powder heap | MassBalance strip `IN 300 · OUT 285 + LOSS 15 · BALANCED`, losses foreign matter 12 · moisture 3 |
| 04 Split | Two jars. One history. | Split for two manufacturers. Both jars remember where every gram came from. | heap pours into jars X and Y | `PWD-01A 185 → MFR X · PWD-01B 100 → MFR Y` |
| 05 Lab | Test the lot, not the name. | A sample from jar X goes to the lab. Results are signed by someone who didn't enter them. Lead comes back high. | instrument ring scans jar X | `Pb 14.2 ppm (bad)`, `Cd ✓`, `As ✓`, `MICROBIAL · MISSING`, `SIGNED ≠ SUBMITTED` |
| 06 Recall | One click. Every sister lot. | Jar Y never failed a test. It came from the same forest. HerbProof finds it, and tells its owner, without touching their records. | top-down contour map, saffron path X → A,B,C → Y | `IMPACT · 6 LOTS · 2 ORGS` |
| 07 Ask | And you can just ask. | (transition into §6) | particles drift out | — |

- Scene change: resin dissolve 700 ms + CA ramp to 0.004 + glass tick (if sound on); HUD labels scramble.
- Dwell egg on 05: after 6 s idle, pollen drifts; caption "*Withania somnifera* pollen. Not a contaminant. We checked."
- Mobile: viewport 70vh, claim above it; particles 2,500; crossfade instead of dissolve. Reduced motion / Lite: static AVIF per scene, no pinning.

##### 6. Tech specs + Compare (Oryzo)
- Title Unbounded 800 64 px "Tech specs" + Instrument Serif italic 24 px muted "It's a ledger for roots. We took it very seriously."
- 3 × 2 spec grid, hairline `border` rules (top and between, not boxed cards): big value Unbounded 800 72 px + mono 11 caption: `1 g` Resolution. Integer grams, no floats, ever. · `15` Invariants, each with a test that fails loudly. · `2` Keys to sign a result. Submitter ≠ signer. · `3` Languages, spoken. English, हिन्दी, मराठी. · `1` Click from a failed test to every sister lot. · `₹0` Running cost. Free tiers, honestly labelled.
- Compare table (no fills, hairline rows), columns HerbProof / Spreadsheet / Blockchain ledger (the last two in `fg-muted`). Rows exactly as on the canvas (5 rows). Honest tone: no ✗ icons, words only.

##### 7. One more thing → Copilot (olive band)
Serif italic 64 px "One more thing." → orb 172 px with the conic activation ring (lime → resin → saffron) and a 48 px glow → Unbounded 88 px "The Copilot." → muted 19 px subtitle → scripted demo panel (the real panel component, light card on the olive band): Devanagari user bubble, ConfirmCard readback (`120 kg · एक सौ बीस किलो`, material, site), Edit / Confirm; then receipt, then the RESERVED refusal (script in `30-copilot-panel.md`, states 4–6). Humour line serif italic 28 px: "It will not sign your lab results. We asked it nicely. It still won't." Feature readouts row (SAME PERMISSIONS AS YOU · CONFIRM BEFORE EVERY WRITE · EVAL-TESTED{ · 100% SAFETY CASES if the report says so}).

##### 8. Walk the story (Messenger + Bruno)
Left: kicker "Don't read about it. Walk it.", Unbounded 64 px "Follow one lot from forest to recall.", lead, buttons accent "Story mode · 9 stops · ~6 min →" (/sandbox?mode=story) and secondary "Free roam · 8 achievements" (/sandbox?mode=roam). Right: the tiny planet (poster or live), dashed lime courier route between 4 station pins, courier capsule, two StoryBubbles (Sunil: "Three bags in. Merge them, then grind." + Kalam "every gram counts"; Farah in bad-fg name line: "Our jar never failed. Why is it flagged?").

##### 9. The Paper
Centred 760 px column on `paper`: Instrument Serif 52 px title "*HerbProof-1:* Mass-conserving lineage with permission-parity agents", mono byline, 120-word abstract (P96), Table 1 R1–R15, Table 2 evals from JSON, Figure 1 lineage SVG, BibTeX block with Copy, then the numbered footnotes ¹–⁴ (NMPB 2017; BMC CAM 2016; Saper et al., JAMA 2004; AYUSH export order 2005) that the marquee and specs reference.

##### 10. Footer (olive band, Igloo particles)
Links Unbounded 600 40 px (Sandbox, GitHub, The Paper, Docs); particle stage right (60k / 15k points, ring ellipse in `border`), shape morphs per hovered link (root → mortar, leaf, flask, resin block), colour by velocity (muted → lime → saffron). Bottom mono row: © line, LITE MODE, SOUND, Credits; `/#debug` lil-gui.

##### 11. Accessibility
Visually hidden `<h1>`; every claim/readout in DOM; canvases `aria-hidden`; skip link to `#story`; Copilot demo transcript disclosure; both themes meet AA (check muted text on paper and on frost).

##### Verification checklist
- [ ] Paper canvas with grid + contours + grain in light; night-lab (#14160F family) in dark; theme toggle persists `hp.theme`; no flat black/near-black page fill anywhere.
- [ ] Hero: the rendered specimen (matches `public/posters/hero-*.webp`) at ≈60% width; scanner sweep with scrambled readouts; cursor lens magnifying the root; HERB behind / PROOF in front; HUD; Kalam notes; LIVE LOT; dolly-in exit into scene 01.
- [ ] Lime marquee with superscript footnotes resolving in §9.
- [ ] Story: one pinned instrument viewport, 7 scenes, scene rail, stats panel per scene, claims verbatim, dissolve + scramble on change, pollen egg.
- [ ] Tech specs 3 × 2 + 5-row compare table, words not icons.
- [ ] Copilot keynote beat with ring orb + scripted demo + humour line.
- [ ] Walk-the-story section links to Story mode and Free roam.
- [ ] Paper with BibTeX + footnotes; footer particle morphs; reduced-motion posters; Lighthouse Perf ≥ 80, A11y ≥ 95.

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

Choreography on load (after the loader exits, `--dur-6`):
1. 0 ms — specimen fades from 0 → 1 with a 12 px rise and the scanner band starts its first sweep.
2. 200 ms — HERB (behind) slides in from x −40 px; PROOF (front) from +40 px (700 ms `--ease-out`), creating the collision moment.
3. 500 ms — HUD tags draw their leader lines (MI-28) one by one, 120 ms apart; each label scrambles in (MI-01).
4. 900 ms — subline focuses in (MI-03); CTAs fade up; the lime marquee starts (40 px/s, pauses on hover).
- Cursor: the magnifier lens (MI-29) over the specimen; CTAs magnetic (MI-05) with arrow nudge (MI-06); links MI-04.
- Scroll: scenes pin with ScrollTrigger; transitions between scenes use the resin dissolve + 1 px chromatic split (Igloo); "One more thing" fades to ink first (Oryzo film cut, 400 ms black hold).
- Scene 05 dwell easter egg (MI-31). Sound opt-in toggle top-right, sound map §5.4.
- Reduced motion: posters, no pin, no lens, no marquee movement.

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

> **Inlined screen spec — `docs/design/screens/02-sandbox.md`** (verification copy lives in the repo and on the canvas)

#### 02 · Sandbox — Story mode + Free roam — `/sandbox`  (v1.1)

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Sandbox.dc.html` (interactive: switch modes, step through all 9 stops, theme tweak). This file is the behaviour spec; use both for verification only.

| Field | Value |
|---|---|
| Theme | light (paper) / dark (night lab) |
| Roles | Public (creates a sandbox session) |
| Influences | **Messenger** (tiny planet, courier, characters who hand you tasks) · **Bruno** (free roam, signposts, achievements, bumpable title) · Igloo (HUD viewport) |
| Data | `GET /api/public/sandbox/roles` · `POST /api/cmd/sandbox.switchUser {roleKey}` · `POST /api/cmd/sandbox.reset` · `GET /api/q/sandbox.storyProgress` / `POST /api/cmd/sandbox.storyAdvance` (progress per visitor session) |
| Query | `?mode=story|roam` (default story on first visit, roam afterwards) · `?stop=1..9` · `?trace=CODE` |

##### 1. Layout
- Top bar: logo + "← Back to site"; centre: segmented pill tabs **Story mode / Free roam** (role=tablist); right: theme toggle + "Reset sandbox ↺".
- Left (flex 999): the **planet viewport** in an Igloo HUD (`frost` glass, brackets, `SCENE · STOP n / 9 · COURIER CARRYING PWD-01` top-left, "DRAG TO SPIN · ONE FINGER ON MOBILE" top-right). Bottom of the viewport: a 9-column **stop rail** (2 px top rule + mono label `01 RECORD`, `02 MERGE` …; done = `fg`, current = #9DBF00, future = `border`).
- Right (340–380 px): mode panel (§3 / §4) and a "Synthetic data" note card.

##### 2. The planet
Sphere r 2.2 (olive gradient `#6E7F4A → #3A4030 → #22261B`, flat shaded, 3 faint latitude/longitude rings), floating extruded "HERBPROOF" letters above (bumpable, Bruno), 6 stations (forest hut, mill with lime-blade fan, two-storey lab with lime flask, factory X with saffron door, factory Y with pulsing saffron beacon, town hall in resin), courier capsule (cream body, lime cap) walking a dashed lime great-circle route. Camera: OrbitControls rotate-only, damping, auto-rotate after 4 s idle, polar 30°–120°. Lighting per design system §8.

##### 3. Story mode (Messenger)
- The courier carries **PWD-01** station to station. At each stop a **StoryBubble** anchors to the station: avatar initial, `NAME · ROLE · STATION` mono line, the character's line, a Kalam aside, a dashed divider and the **task** with a checkbox, then an accent button "Do it in the app as {Role} →" (calls `sandbox.switchUser` and deep-links to the exact screen with the Follow-the-lot TourCoachMark active).
- Right panel: kicker `STORY MODE · STOP n / 9`, Unbounded 40 px stop title, one "why it matters" sentence, Back / "Next stop →", and the note "The courier walks to the next station when you finish the task in the app. Next skips ahead without doing it."
- Completing the real command (detected via the command bus / `storyAdvance`) ticks the checkbox, plays the courier walk (1.8 s along the route) and a 🌿-free confetti of 12 resin specks, then opens the next bubble.
- The nine stops (copy verbatim):

| # | Character · station | Title | Line | Kalam aside | Task | Deep link |
|---|---|---|---|---|---|---|
| 1 | Asha · collector · forest hut | Record the harvest | We picked 120 kg of ashwagandha root this morning. Can you write it down before the truck comes? | her name goes on the lot | Record a 120 kg harvest as a lot | /app/lots/new |
| 2 | Sunil · processor · the mill | Merge three bags | Three collector bags just arrived. Merge them into one lot, nothing averaged away. | 100 + 80 + 120 = 300 | Merge AGG-01 from 3 lots | /app/operations/new?type=merge |
| 3 | Sunil | Grind it | Clean and grind it. The machine never gives back exactly 300. | 15 kg lost, all of it named | Process AGG-01 with losses | /app/operations/new?type=process |
| 4 | Sunil | Split for two buyers | Two manufacturers want powder. Split it 185 and 100. | two jars, one history | Split PWD-01 into PWD-01A / B | /app/operations/new?type=split |
| 5 | Meera · QA · factory X | Receive with damage | Five kilos arrived torn. Receive what is actually here. | 180 + 5 damaged = 185 | Receive TR with a discrepancy | /app/transfers/[id] |
| 6 | Ravi · lab tech · the lab | Enter results | Sample from jar X is in. Lead reads 14.2 ppm. | I enter, I never sign | Enter and submit the result set | /app/lab/orders/[code] |
| 7 | Dr Iyer · lab signatory | Sign it | Ravi submitted. I check and sign. The Copilot can fill the screen but cannot sign. | second key | Sign result set v1 | /app/lab/signoff/[code] |
| 8 | Meera | Decide and trace | Lead is over the demo limit. Reject 150, quarantine 29.5, then trace where it came from. | one click → sister lots | Decide, then raise an investigation | /app/qa/reviews/[id] → /app/trace/[code] |
| 9 | Farah · QA · factory Y | The sister lot | Our jar never failed. Why is it flagged? Show me the trace. | flags, not edits | Review the flag on PWD-01B | /app/trace/PWD-01B |

- The seed (`sandboxStory.ts`) supports a **story reset** that rewinds to the state before stop 1 for this visitor's walkthrough copy (per-visitor story orgs are out of scope: Story mode uses the shared sandbox and skips stops already done by others, with "Already done by another visitor · see it →").

##### 4. Free roam (Bruno)
- Signposts on the planet (`↖ Forest hut · Collector A`, etc., factory Y in a dashed saffron tag). Clicking a station or signpost opens the role card ("Enter as {Role} →" / Cancel) as before.
- Right panel: "Pick a role. Break things." + the **AchievementsBoard** (4 × 2; 3 unlocked shown on canvas). Achievements and triggers are in the design-system component.
- Hidden: bump the floating letters; `#debug` lil-gui; pollen (landing); 404 tray.

###### 4b. More from Bruno's portfolio (v1.4)
Bruno's 2025 portfolio keeps visitors playing with shared counters, a daily leaderboard, achievements from easy to cryptic with a completion time, a joke cookie stand, and one UI click sound pitched down on close. HerbProof's versions:
- **Story-mode leaderboard.** Time from stop 1 to stop 9 is recorded (only if all 9 were done, not skipped). Top 10 shown on a signpost at the forest hut, resets daily at 00:00 IST; names are the visitor's chosen 3-letter initials (no account needed). Table `story_runs(id, initials, ms, day)`; insert is rate-limited per IP.
- **Achievement completion time.** The AchievementsBoard shows "all 8 in 14 min 32 s" once complete; two of the eight are cryptic (hint text only: "Some lots are made of other lots" → merge 3+ inputs; "Nothing is lost if it's named" → a process with every loss category used).
- **The cookie jar.** A small jar on the mill's counter: "We don't use tracking cookies. Have one anyway?" Clicking it eats a cookie (crumb particles) and increments a global counter shown above the jar ("2,184 cookies eaten"). One row in `site_counters`.
- **Respawn.** Falling off the planet edge in Free roam (dragging the courier off) respawns it at the hut with a soft pop and the toast "The courier is fine. The lot is fine."
- **Sound.** One click sample everywhere (MI-30); playbackRate 0.85 on close.

###### 4c. Walkthrough rules carried from Messenger (v1.4)
- No arrows, no modal tutorials: guidance comes only from characters (StoryBubbles) and the target's soft lime halo.
- Your pace: a stop never times out; "Next stop" can skip; the Story can be left and resumed from the same stop (`user.tour_step`).
- Follow camera: the planet rotates to keep the courier and the active station in frame (lerp .06); the user can drag to look around and it eases back after 3 s idle.
- Positional sound (opt-in): each station has a quiet ambient loop (forest birds, mill hum, lab fridge, factory fans) panned by its screen position; the active station is 6 dB louder.

##### 5. Reset, states, responsive
- Reset: confirm dialog (shared sandbox warning), success toast "Sandbox reset. The lead is high again.", rate limit 2 min with countdown.
- Cold API: rail and panels skeleton; banner "Waking the server. Free tier, about a minute. Worth it." Planet still renders.
- WebGL off / Lite / reduced motion: planet poster + the same bubbles anchored to fixed positions; rail and panels unchanged.
- < 1024: viewport on top (60vh), panel below; < 768: bubbles become a bottom sheet.

##### Verification checklist
- [ ] Mode tabs (Story / Free roam) with URL `?mode=` and HUD viewport.
- [ ] Nine stops with exact copy, characters, tasks and deep links; rail reflects progress; Back / Next.
- [ ] Completing the real command advances the courier and ticks the task.
- [ ] Free roam signposts, role card, achievements board.
- [ ] Both themes; reset + cold start + Lite fallbacks.

##### Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Story-mode stops: the NPC speech bubble pops (scale .92 → 1, spring) next to its target; the target gets a soft lime halo (box-shadow 0 → 8 px, 400 ms). No arrows (Messenger rule).
- Stop complete → MI-21 achievement; the stop counter rolls (MI-02); progress dots fill left→right.
- Free roam: achievements panel slides from the right (240 ms); unlocked badges flip (rotateY 180°, 400 ms).
- Entering/leaving the sandbox: MI-19 resin wipe.
- 404 physics tray (Bruno): items drop with gravity (Matter.js), bounce twice, draggable; reduced motion = static stack.


> **Inlined design-system section — 9.21 Walkthrough components**

##### 9.21 Walkthrough components
- **StoryBubble** (Messenger): avatar disc 32px with the character initial, name in mono 11, bubble `bg-card` + `border`, radius 10 10 10 2, 14px text, max 320px, a task line with a lime check when done. Appears above a planet station or anchored to an app element.
- **TourCoachMark** (in-app): 320px card anchored by a 1px `hud` leader line to a highlighted element (2px `lime` ring + dimmed rest at `overlay`). Header "STEP 3 / 9 · FOLLOW THE LOT" mono 11, title 14/600, Kalam hint line, buttons Back / Next (Next disabled until the real action fires), "Skip tour".
- **HudFrame** (Igloo): wraps any scene or hero. 16px corner brackets 1.5px `hud`, crosshair 12px, top-left scene index, top-right coordinates, bottom-left object name, bottom-right scale bar (`0 ─── 10 cm`).
- **AchievementsBoard** (Bruno): 4×2 grid of 120px tiles, locked = dashed `border` + `fg-faint` glyph, unlocked = `lime` fill with ink glyph and name.

**Acceptance:** Playwright `story.spec.ts`: Story mode stop 1 → do it in the app → return → stop 2 is current; cookie jar increments the counter once per click; leaderboard rejects a run under 90 s.
**Commit:** `feat(web): sandbox planet with story mode, free roam and achievements [screen 02]`

### P92 · Public 404 physics tray
**When:** 12 Jan morning · **Depends on:** P87
1. Install `@react-three/rapier` (lazy, only on `not-found`).
2. Scene: a tray (static cuboid) on `frost`; extruded "4", "0", "4" (Unbounded via `TextGeometry` with a converted typeface JSON generated at build time with `facetype.js`-style conversion, committed under `src/three/fonts/unbounded-800.json`, subset to the digits) and 4 resin blocks as dynamic bodies; drag with pointer constraints; throw with release velocity.
3. Achievement "Gravity checks out" when all three digits leave the tray bounds.
4. Copy and buttons from screen 31; reduced motion → a static arrangement.
**Commit:** `feat(web): public 404 physics tray [screen 31]`
