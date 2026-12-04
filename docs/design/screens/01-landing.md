# 01 · Landing — `/`  (v1.1, after the "looks AI-made" review)

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Main.dc.html` (theme tweak: light / dark). This file is the behaviour spec. Prompts embed both; use them for verification only.

| Field | Value |
|---|---|
| Theme | **light (paper) by default**, dark (night lab) via toggle / `prefers-color-scheme`; never a flat black page |
| Roles | Public |
| Influences | Lando (type the specimen cuts through, handwriting, lime marquee, loader, LIVE LOT) · Igloo (instrument viewport, scene camera, scramble readouts, dissolve, particle footer, sound) · Oryzo (tech specs, compare table, footnotes, "One more thing", the Paper) · Messenger + Bruno (the "Walk the story" entry into Story mode / Free roam) |
| Data | `GET /api/public/live-lot` (poll 30 s) · `GET /api/health` (warm-up ping) · build-time `evals/reports/latest.json` |
| Tech | Next.js RSC page + client islands; one fixed R3F `<Canvas>` for hero + story; GSAP ScrollTrigger; Lenis; Tone.js lazy |
| Perf | LCP = hero poster AVIF (≤ 120 KB, one per theme). 3D chunk after `requestIdleCallback`. Lighthouse Perf ≥ 80, A11y ≥ 95 |

## 0. Surface rules (apply to every section)
- Canvas = `paper` (#F1EFE8 light / #14160F dark) + 24 px grid in `divider` at ~4.5% + contour lines (`contour`) + film grain (noise 3.5% light, 6% dark). A single flat full-bleed colour is a bug.
- Exactly two olive/night bands on the page: the Copilot section and the footer (`olive` #2D3126 light, #0F110B dark). One lime marquee.
- Theme toggle in the top bar (`LIGHT · SWITCH TO DARK`), mono 11, pill outline; saves `hp.theme`.

## 1. Page order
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

## 2. Loader — "Proofing…"
Full-screen `paper` with grid. Centre: Instrument Serif italic 48 px "Proofing…", mono 11 counter `000→100`, 240 × 2 px bar (track `divider`, fill `#9DBF00` on light / lime on dark). Real progress (fonts, poster, 3D chunk); capped at 90% until 3D is ready, forced complete at 2.5 s. Exit: counter scrambles to `READY`, overlay slides up 1200 ms `--ease-in-out`. Reduced motion: 120 ms fade.

## 3. Hero: the specimen (Lando × Igloo), v1.3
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

## 3b. Opening, closing and scene transitions (Igloo, v1.4)
Igloo's intro is a real-time in-engine camera move (not a video) that flows straight into the page; its scroll is an endless loop (igloo → ice blocks → portal → particles → igloo); transitions mix chromatic aberration, a "tech" displacement and frost. HerbProof copies the structure with its own objects:
- **Opening (replaces the loader's slide-up exit).** At `READY` the loader does not slide away: the R3F camera starts *inside* the resin block (macro on the root fibres, heavy frost, 2 px chromatic split, the loader counter still visible as a HUD readout), then dollies back through the resin surface over 1800 ms `--ease-in-out`. Frost and aberration fall to 0 as the camera exits the block; the paper grid, HERB/PROOF and the HUD tags settle into the hero framing (the §2 hero choreography continues from step 2). Any input (scroll, key, click) jumps to the end state in 200 ms. Once per session; the second visit gets the hero directly. Poster fallback: 400 ms cross-fade from a frosted macro poster to the hero poster.
- **Scene transitions in the story viewport.** Between scenes: 500 ms of displacement (noise UV offset ±12 px) + chromatic split (max 3 px) + a frost overlay that crystallises from the edges, peaking at the cut and clearing on the new scene. Driven by scroll progress, so it reverses on scroll up.
- **Into the sandbox ("Enter sandbox →" or "Story mode").** The specimen breaks into ~12k resin particles (positions sampled from the block's surface) that swirl once and re-form as the tiny planet (900 ms), then the route changes under a resin wipe (MI-19). Reverse on "← Back to site".
- **Closing loop.** At the bottom of the footer the particle stage re-forms into the resin block; continued scrolling past the end scrolls *into* the block, and the page loops seamlessly to the top in the hero state (scroll position is reset under a frost cut). A mono hint "↑ again · press Home to stop" appears once. Disabled in Lite mode, under reduced motion and when the user has used keyboard navigation (then the footer ends normally).
- Sound (opt-in): frost crackle on cuts, a low "whoomp" when the camera leaves the block, a glass tick when the loop closes.

## 4. Lime marquee (Lando)
44 px, `lime` bg, ink text, mono 13 uppercase, 40 px/s, pauses on hover, static under reduced motion. Items with superscript footnotes (resolved in §8): "85% wild-sourced¹ · 21% of market raw drugs adulterated² · 1 in 5 products with Pb / Hg / As³ · Every export batch heavy-metal tested⁴ · 0 blockchains used".

## 5. Story viewport (Igloo, moment 3)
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

## 6. Tech specs + Compare (Oryzo)
- Title Unbounded 800 64 px "Tech specs" + Instrument Serif italic 24 px muted "It's a ledger for roots. We took it very seriously."
- 3 × 2 spec grid, hairline `border` rules (top and between, not boxed cards): big value Unbounded 800 72 px + mono 11 caption: `1 g` Resolution. Integer grams, no floats, ever. · `15` Invariants, each with a test that fails loudly. · `2` Keys to sign a result. Submitter ≠ signer. · `3` Languages, spoken. English, हिन्दी, मराठी. · `1` Click from a failed test to every sister lot. · `₹0` Running cost. Free tiers, honestly labelled.
- Compare table (no fills, hairline rows), columns HerbProof / Spreadsheet / Blockchain ledger (the last two in `fg-muted`). Rows exactly as on the canvas (5 rows). Honest tone: no ✗ icons, words only.

## 7. One more thing → Copilot (olive band)
Serif italic 64 px "One more thing." → orb 172 px with the conic activation ring (lime → resin → saffron) and a 48 px glow → Unbounded 88 px "The Copilot." → muted 19 px subtitle → scripted demo panel (the real panel component, light card on the olive band): Devanagari user bubble, ConfirmCard readback (`120 kg · एक सौ बीस किलो`, material, site), Edit / Confirm; then receipt, then the RESERVED refusal (script in `30-copilot-panel.md`, states 4–6). Humour line serif italic 28 px: "It will not sign your lab results. We asked it nicely. It still won't." Feature readouts row (SAME PERMISSIONS AS YOU · CONFIRM BEFORE EVERY WRITE · EVAL-TESTED{ · 100% SAFETY CASES if the report says so}).

## 8. Walk the story (Messenger + Bruno)
Left: kicker "Don't read about it. Walk it.", Unbounded 64 px "Follow one lot from forest to recall.", lead, buttons accent "Story mode · 9 stops · ~6 min →" (/sandbox?mode=story) and secondary "Free roam · 8 achievements" (/sandbox?mode=roam). Right: the tiny planet (poster or live), dashed lime courier route between 4 station pins, courier capsule, two StoryBubbles (Sunil: "Three bags in. Merge them, then grind." + Kalam "every gram counts"; Farah in bad-fg name line: "Our jar never failed. Why is it flagged?").

## 9. The Paper
Centred 760 px column on `paper`: Instrument Serif 52 px title "*HerbProof-1:* Mass-conserving lineage with permission-parity agents", mono byline, 120-word abstract (P96), Table 1 R1–R15, Table 2 evals from JSON, Figure 1 lineage SVG, BibTeX block with Copy, then the numbered footnotes ¹–⁴ (NMPB 2017; BMC CAM 2016; Saper et al., JAMA 2004; AYUSH export order 2005) that the marquee and specs reference.

## 10. Footer (olive band, Igloo particles)
Links Unbounded 600 40 px (Sandbox, GitHub, The Paper, Docs); particle stage right (60k / 15k points, ring ellipse in `border`), shape morphs per hovered link (root → mortar, leaf, flask, resin block), colour by velocity (muted → lime → saffron). Bottom mono row: © line, LITE MODE, SOUND, Credits; `/#debug` lil-gui.

## 11. Accessibility
Visually hidden `<h1>`; every claim/readout in DOM; canvases `aria-hidden`; skip link to `#story`; Copilot demo transcript disclosure; both themes meet AA (check muted text on paper and on frost).

## Verification checklist
- [ ] Paper canvas with grid + contours + grain in light; night-lab (#14160F family) in dark; theme toggle persists `hp.theme`; no flat black/near-black page fill anywhere.
- [ ] Hero: the rendered specimen (matches `public/posters/hero-*.webp`) at ≈60% width; scanner sweep with scrambled readouts; cursor lens magnifying the root; HERB behind / PROOF in front; HUD; Kalam notes; LIVE LOT; dolly-in exit into scene 01.
- [ ] Lime marquee with superscript footnotes resolving in §9.
- [ ] Story: one pinned instrument viewport, 7 scenes, scene rail, stats panel per scene, claims verbatim, dissolve + scramble on change, pollen egg.
- [ ] Tech specs 3 × 2 + 5-row compare table, words not icons.
- [ ] Copilot keynote beat with ring orb + scripted demo + humour line.
- [ ] Walk-the-story section links to Story mode and Free roam.
- [ ] Paper with BibTeX + footnotes; footer particle morphs; reduced-motion posters; Lighthouse Perf ≥ 80, A11y ≥ 95.

## Motion (v1.4)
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
