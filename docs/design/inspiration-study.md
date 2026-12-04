# HerbProof — Inspiration Study

> Status: v1.0 · 4 Dec 2026 · Input to `design-system.md`.
> Mix ratio agreed with the owner: **Igloo Inc + Oryzo + Lando Norris = majority (≈80%)**, **Messenger + Bruno Simon = minority (≈20%)**.
> Legend: **[S]** = taken from a published source (case study, studio blog, or a reputable breakdown). **[I]** = inferred from public descriptions or screenshots; check this by visiting the live site before copying a value.
> Rule: we study **principles, mechanics and moods**. We never copy assets, models, shaders, copy text, logos or exact layouts. All 3D in HerbProof is procedural or original.

---

## 1. Igloo Inc — igloo.inc (abeto × Bureaux) · Awwwards Site of the Year 2024

### 1.1 What it is
- [S] The corporate site of Pudgy Penguins' parent company. It is **one frozen 3D world**. Every portfolio company sits **inside its own block of ice**, and each block's shape is grown procedurally.
- [S] Stack: three.js, three-mesh-bvh, Svelte, GSAP, Vite. Assets were made in Houdini and Blender. The volume data was exported from VDB to a custom compressed format that is smaller than a typical web image.
- [S] Load weight is about 14–15 MB, mobile Lighthouse is about 59, and LCP is about 1.9 s (dappasol, Nov 2026).

### 1.2 Sequence (in order)
1. [S] **Intro**: a real-time intro, "somewhere between a sci-fi title crawl and a luxury brand ad". It starts with a **wireframe igloo inside a web of connected points**, then cuts to a **full igloo of glowing ice blocks** on a snowy mountain. The blocks lift away and settle back.
2. [S] The first screen gives **one instruction only**: "Scroll down to discover".
3. [S] Scroll **drives the camera** (GSAP-timed) into floating ice cubes. Each cube holds one portfolio company and carries the label **"CLICK TO EXPLORE"**.
4. [S] Later scenes include a figure made of particles, a glowing ring of ice fragments, and a rough crystal cube with labels around it.
5. [S] **Footer**: a particle simulation on a circular stage forms a penguin. Hovering or selecting a link (Medium, LinkedIn, X) **morphs the particles into a new shape**. The particles **change colour with velocity and glow**, timed to Bureaux's audio.

### 1.3 UI language
- [S] **The interface reads like a scientific instrument.** Monospace labels such as `PORTFOLIO_CO_03` and `TEMP 26.60` connect to objects with **thin leader lines**.
- [S] **All UI text is rendered in WebGL** with SDF fonts. Letter scramble works by offsetting the SDF texture, and glitches are cheap shader tricks. (Lesson they publish: animate in canvas, but **keep the real text in the DOM** for accessibility.)
- [S] A **"Sound: Off" toggle sits bottom-left on every screen**. Sound is opt-in and never autoplays.
- [S] Monospace text sits small in the screen corners.
- [S] Palette: **ice, snow and fog in cool greys**, with almost no other colour. The **glow inside the igloo is the focal point**. Theme colour `#f4f3f0` (warm off-white).
- [S] Transitions: the camera drifts between scenes with **chromatic aberration**, and scenes change with **frost dissolves**.

### 1.4 Principles we take (majority)
| # | Principle | HerbProof translation |
|---|---|---|
| I-1 | **One material holds everything** | **Resin.** Every lot is a translucent **amber-resin specimen block** (lab-preserved botanical sample), our version of Igloo's ice. |
| I-2 | Objects instead of cards | On the landing page, lots and collectors are resin objects, not tiles. In the app, the "specimen chip" reuses this as a 2D visual. |
| I-3 | Instrument-readout UI | Monospace labels with leader lines: `LOT-2026-000123`, `Pb 12.4 ppm`, `HOLDER: MFR-X`. Used on the landing page and in the app's lot header. |
| I-4 | One instruction on the first screen | Landing: "Scroll to trace the root". |
| I-5 | Scramble text | Codes and numbers resolve with a 400 ms character scramble (DOM version, not canvas). |
| I-6 | Opt-in sound, toggle always visible | "SOUND: OFF" at bottom-right (bottom-left is taken by the Live Lot widget, see L-3). |
| I-7 | Frost dissolve + chromatic aberration | **Resin dissolve** (noise threshold, amber edge glow) + chromatic aberration ≤ 0.004 during scene changes. |
| I-8 | Particle footer that morphs per link | Footer particles morph into **root → mortar & pestle → flask → leaf** per hovered link, with colour from velocity (ink → lime → saffron). |
| I-9 | Load heavy things in the background | Shader warm-up after first paint; first screen is a static poster. |

---

## 2. Oryzo AI — oryzo.ai (Lusion) · Awwwards Site of the Month, April 2026

### 2.1 What it is
- [S] A deadpan **launch page for a cork coaster presented as premium AI hardware**. The joke is the gap between a mundane object and keynote-level seriousness: "If we can sell this, we can sell anything."
- [S] Tone: keynote confidence with restraint. It sits between Apple-style restraint and immersive theatre. It is self-aware but believable.
- [S] Long scroll (≈63 screens reported). **One object, one claim per scroll stop**, and the model turns at each stop. Mobile performance is weak (Lighthouse 26, LCP 48 s): this is a warning for us, not a feature.

### 2.2 Structure and devices
- [S] It follows the standard product-page order: **hero → key benefit → usage → specs → reviews → comparisons → purchase**.
- [S] The hero is a **lived-in creative desk scene**, with type treated as a **prop inside the scene**.
- [S] Launch tropes: a **hand grabs the product as the title reveals**; an **Action-button-style rainbow border activation**; a dramatic ~1-minute **founder video** with infographic motion; a fake **academic release "Oryzo 1"** with model downloads, a paper, a GitHub link and a **BibTeX block**.
- [S] **Hidden detail**: in the extreme close-up section, tiny **tardigrades appear if you stay long enough**.
- [S] Humour: absurd claims slide gently from serious to silly ("removing AI from our AI product").

### 2.3 Visual system
- [S] **About 99% of the type is one family.** They removed five type styles to stay disciplined.
- [S] **Section transitions switch to an old-fashioned magazine typeface set.** Transitions are the one place the UI gets loud.
- [S] **Four colours: cream, near-black, muted olive, orange.**
- [S] Illustrations are **hand-drawn technical sketches**, Leonardo-style anatomical studies. Small sketches are scattered across scenes and **painted onto 3D surfaces**.
- [S] The UI is **intentionally quiet** so the renders, illustrations and copy carry the weight. Motion is dialled down: **seamless transitions over flashy moments**. Rive is used for interactive motion.

### 2.4 Principles we take (majority)
| # | Principle | HerbProof translation |
|---|---|---|
| O-1 | One object at the centre of every section | The **ashwagandha root lot** stays centred through the whole landing scroll: root → resin block → fused block → powder → two jars → specimen under the lab → recall glow. |
| O-2 | One claim per scroll stop | Each landing stop makes one claim: "Every gram is accounted for.", "A signature can't be forged by AI." (Copy in §4 of `screens/01-landing.md`.) |
| O-3 | Product-launch theatre, credible but self-aware | The **Copilot launch section** in keynote style, with the rainbow-border "activation" when the mic turns on. Gentle humour: *"It will not sign your lab results. We asked it nicely. It still won't."* |
| O-4 | Fake academic release → **real** engineering | Our "paper" section is **real**: "HerbProof-1: Mass-conserving lineage with permission-parity agents", with the R1–R15 rules table, the eval pass rates and a **BibTeX block** that cites the repo. This is the recruiter bait. |
| O-5 | Four-colour discipline + one type family | Core palette has 5 colours (§3 of the design system); Geist carries ~90% of type. |
| O-6 | Magazine typeface only at transitions | **Instrument Serif italic** appears only in section-transition interstitials and pull quotes. |
| O-7 | Hand-drawn technical sketches | **Ayurvedic-manuscript / herbarium-sheet sketches** (root anatomy, mortar & pestle, plant-part labels in Devanagari) as SVG line art. They are drawn by hand or generated as SVG strokes, never AI-generated imagery passed off as hand-drawn. |
| O-8 | Hidden dwell detail | If the cursor stays still on the lab close-up for 6 s, tiny **pollen grains** drift across the specimen and a microscopic caption appears: "*Withania somnifera* pollen. Not a contaminant. We checked." |
| O-9 | Quiet UI, transitions get the drama | The app itself stays quiet. Drama is reserved for scene transitions and three "moments" (§7 of the design system). |

---

## 3. Lando Norris — landonorris.com (OFF+BRAND) · Awwwards Site of the Year 2025

### 3.1 What it is
- [S] A personal-brand site with ordinary site jobs (news, merch, results, partners) and **one 3D signature**: a **real-time three.js helmet driven by scroll**. Rive handles the small motion. Built on Webflow.
- [S] Page weight is only 172 KB, but mobile LCP is high. The lesson: **one signature object, the rest plain and fast**.

### 3.2 Hero and devices
- [S] The hero opens on a **helmet splitting across his face**. **Reactive, blob-like overlays animate across the hero image as the cursor moves**, revealing or covering his face with helmet layers. The person and helmet are separate layers reacting independently to the pointer, with an automatic diagonal reveal sweep.
- [S] A **"Next Race" widget is anchored bottom-left**: session names, day and time, "UNITED KINGDOM TIME".
- [S] **Contour-line animation** ripples behind the hero like a circuit map.
- [S] The information architecture is split into two zones: **On Track** (results, stats) and **Off Track** (culture, partners). There is also a **helmet hall of fame** gallery.
- [S] Hero type is huge and stacked: "LANDO / NORRIS", "McLAREN FORMULA 1 DRIVER". The results ticker uses big ordinal stats (7th, POLE, 3RD) with year and race beneath.
- [S] The page title doubles as the loader joke: **"Load Norris"**.
- [S] Palette (DesignRush extraction): **`#CBF902` / `#D2FF00` neon lime**, **`#2D3126` dark olive**, **`#F4F3F1` off-white**, **`#7F8177` stone**; near-black **`#111112`**. The lime comes from his helmet livery.

### 3.3 Principles we take (majority)
| # | Principle | HerbProof translation |
|---|---|---|
| L-1 | Hero = split identity revealed by cursor blobs | **Hero: hand-drawn herbarium sketch of the ashwagandha root (paper layer) over a WebGL resin-specimen layer.** Metaball blobs follow the cursor and reveal the "lab truth" underneath: the resin block, readout labels, and a lead value glowing saffron. An automatic diagonal reveal sweep runs on load and on touch devices. |
| L-2 | Huge stacked display type | "HERB / PROOF" in **Unbounded 800**, `clamp(72px, 14vw, 220px)`, tight leading 0.86, plus a lime underline bar. |
| L-3 | Next-Race widget bottom-left | **"LIVE LOT" widget bottom-left**: the latest sandbox event, e.g. `PWD-01B · UNDER INVESTIGATION · 2 min ago`, with a pulsing saffron dot. Clicking it opens the trace. |
| L-4 | Contour lines like a circuit | **Topographic contour lines of the source forest** (Nashik hills), animated as a slow ripple behind the hero. The same contour motif becomes the background grid of the trace page. |
| L-5 | Two-zone IA | Landing nav is split into **"In the Field"** (collect → process → lab → ship) and **"In the Lab"** (rules, paper, Copilot, evals). |
| L-6 | Ordinal stat ticker | A horizontal ticker of real numbers from the research, e.g. `85% WILD-SOURCED`, `21% ADULTERATED RAW DRUGS`, `1 IN 5 PRODUCTS WITH HEAVY METALS (2004)`, each with source + year beneath in mono. |
| L-7 | Loader pun | Loader text **"Proofing…"** (dough proofing) with a 0–100 mono counter and a lime bar. |
| L-8 | Neon lime on near-black | **Chlorophyll lime `#D2FF00`** on **ink `#111112`** for the brand moments; the app uses lime sparingly. |
| L-9 | Plain and fast everywhere else | Landing is the only scroll-scrubbed 3D page. The app stays fast (static UI, small CSS/SVG motion). |

---

## 4. Messenger — messenger.abeto.co (abeto) · Awwwards Developer Site of the Year 2025 (minority)

- [S] A free browser game where you deliver letters on a **tiny planet you can run around in about 30 seconds**. Walking on a sphere makes the curvature ever-present.
- [S] Seven areas, ~15 minutes long, up to 10 other players visible, **3D emoji** for communication, one-finger phone input, character customisation, a calm soundtrack, and compressed geometry and textures (≈5.6 MB).
- **We take (minority):**
  - M-1: **The sandbox role picker is a tiny planet.** Four stations (Collector hut, Mill, Lab, Factory X/Y) sit on a low-poly sphere. Drag to spin it, click a station to "enter as" that role.
  - M-2: **Deliveries = transfers.** On the planet, a tiny courier walks the dispatch path between stations as a looping idle animation.
  - M-3: **3D emoji reactions**: when a sandbox action succeeds, a small emoji pops above the station (🌿 lot created, 📦 dispatched, 🧪 signed, ⚠️ investigation).
  - M-4: **One-finger input** on mobile.
  - M-5: **Calm opt-in ambience** (shared with I-6).

## 5. Bruno Simon — bruno-simon.com (2025 rebuild) · Awwwards Site of the Month, January 2026 (minority)

- [S] A portfolio you **drive**: a small car on an island with physics (objects fall, roll, collide), day/night cycle, seasons, weather, achievements that unlock skins, and mouse/keyboard/touch/gamepad input.
- [S] Built on Three.js with WebGPU where available and TSL shaders, plus Rapier physics. The 2019 version placed the car to **bump the title "BRUNO SIMON"**, to show at once that things can be moved. It has a hidden `#debug` URL.
- **We take (minority):**
  - B-1: **One verb, toy physics**. The **404 page** is a small physics tray: drag resin lot-blocks, knock over the "404" letters (Rapier or a lightweight solver).
  - B-2: **Achievements** (sandbox only, playful): "First Trace", "Mass Balanced", "The Copilot Said No", "Recall Hero". They appear as small lime toasts and are stored in localStorage.
  - B-3: **`#debug`**: the landing and sandbox scenes expose a lil-gui panel (FPS, DPR, particle count, toggle post-processing) at `/#debug`.
  - B-4: **Bump-the-title moment**: on the sandbox planet, the floating "HERBPROOF" letters can be knocked by clicking.

---

## 6. Synthesis: the HerbProof direction ("Specimen")

**One sentence:** *A herbarium specimen preserved in resin, examined like an instrument readout, launched like a keynote product, and revealed the way a race helmet is revealed.*

| Layer | Source mix | Where it shows |
|---|---|---|
| Material | Igloo (ice → **resin**) | Landing 3D, sandbox planet, 404, specimen chips in the app |
| Narrative | Oryzo (one object, one claim per stop, keynote theatre, fake paper → **real paper**) | Landing scroll, Copilot launch, "Paper" section |
| Hero and brand energy | Lando (cursor-blob reveal, stacked display type, lime/ink, bottom-left live widget, contour lines, loader pun) | Landing hero, loader, trace page background, the passport's top band |
| UI voice | Igloo (instrument readout, mono labels, leader lines, scramble) + Oryzo (quiet UI, one family) | Everywhere |
| Play | Messenger (tiny planet, deliveries, 3D emoji) + Bruno (one verb, physics, achievements, #debug) | Sandbox picker, 404, achievements |

**Where the drama goes (and doesn't):**
- **Loud:** landing, sandbox planet, recall moment on the trace page, Copilot activation, public passport header, 404, loader.
- **Quiet and fast:** every workspace screen (lists, forms, lab grid, QA dossier). These get the type, colour, mono readouts and 150–250 ms motion only. **No WebGL in workspace screens except the optional specimen thumbnail (static image) and React Flow on the trace page.**

**Performance budget (because Oryzo and Lando both score badly on mobile):**
- Landing first paint is static HTML plus a poster (AVIF). The 3D bundle is ≤ 900 KB gzipped JS, loaded after LCP.
- DPR is capped at 1.5 on mobile and 2 on desktop. Rendering pauses when the canvas is off-screen.
- `prefers-reduced-motion` gets the poster plus DOM text with no scrubbing.
- Lighthouse landing target: Performance ≥ 80 (agreed trade-off), Accessibility ≥ 95.

---

## 7. Source list
- Igloo: frontenddesignbasics.vercel.app/docs/cases/igloo-inc · webgpu.com/showcase/igloo-inc-procedural-crystals · mesh3d.gallery/website/igloo-inc · colorlib.com/wp/animation-websites · dappasol.com/guides/3d-website-examples · awwwards.com/annual-awards-2024/site-of-the-year
- Oryzo: blog.lusion.co/oryzo-bts-part-1-7-concept-and-creative-direction · blog.lusion.co/oryzo-bts-part-3-7-website-ux-ui-and-illustrations · tympanus.net/codrops/2026/04/13/lusion-where-digital-craft-meets-ambitious-experimentation
- Lando: itsoffbrand.com/our-work/lando-norris · designrush.com/best-designs/websites/lando-norris-website-design · designrush.com/agency/website-design-development/trends/web-design-best-practices · dappasol.com/guides/3d-website-examples · webflow.com/blog/microinteractions
- Messenger: 80.lv/articles/deliver-mail-on-tiny-colorful-planet-in-this-relaxing-web-game · en.wikipedia.org/wiki/Messenger_(video_game) · thanor.ai/blog/best-3d-websites
- Bruno: awwwards.com/brunos-portfolio-case-study.html · medium.com/@bruno_simon/bruno-simon-portfolio-case-study · thanor.ai/blog/best-3d-websites
