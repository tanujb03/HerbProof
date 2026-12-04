# 02 · Sandbox — Story mode + Free roam — `/sandbox`  (v1.1)

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Sandbox.dc.html` (interactive: switch modes, step through all 9 stops, theme tweak). This file is the behaviour spec; use both for verification only.

| Field | Value |
|---|---|
| Theme | light (paper) / dark (night lab) |
| Roles | Public (creates a sandbox session) |
| Influences | **Messenger** (tiny planet, courier, characters who hand you tasks) · **Bruno** (free roam, signposts, achievements, bumpable title) · Igloo (HUD viewport) |
| Data | `GET /api/public/sandbox/roles` · `POST /api/cmd/sandbox.switchUser {roleKey}` · `POST /api/cmd/sandbox.reset` · `GET /api/q/sandbox.storyProgress` / `POST /api/cmd/sandbox.storyAdvance` (progress per visitor session) |
| Query | `?mode=story|roam` (default story on first visit, roam afterwards) · `?stop=1..9` · `?trace=CODE` |

## 1. Layout
- Top bar: logo + "← Back to site"; centre: segmented pill tabs **Story mode / Free roam** (role=tablist); right: theme toggle + "Reset sandbox ↺".
- Left (flex 999): the **planet viewport** in an Igloo HUD (`frost` glass, brackets, `SCENE · STOP n / 9 · COURIER CARRYING PWD-01` top-left, "DRAG TO SPIN · ONE FINGER ON MOBILE" top-right). Bottom of the viewport: a 9-column **stop rail** (2 px top rule + mono label `01 RECORD`, `02 MERGE` …; done = `fg`, current = #9DBF00, future = `border`).
- Right (340–380 px): mode panel (§3 / §4) and a "Synthetic data" note card.

## 2. The planet
Sphere r 2.2 (olive gradient `#6E7F4A → #3A4030 → #22261B`, flat shaded, 3 faint latitude/longitude rings), floating extruded "HERBPROOF" letters above (bumpable, Bruno), 6 stations (forest hut, mill with lime-blade fan, two-storey lab with lime flask, factory X with saffron door, factory Y with pulsing saffron beacon, town hall in resin), courier capsule (cream body, lime cap) walking a dashed lime great-circle route. Camera: OrbitControls rotate-only, damping, auto-rotate after 4 s idle, polar 30°–120°. Lighting per design system §8.

## 3. Story mode (Messenger)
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

## 4. Free roam (Bruno)
- Signposts on the planet (`↖ Forest hut · Collector A`, etc., factory Y in a dashed saffron tag). Clicking a station or signpost opens the role card ("Enter as {Role} →" / Cancel) as before.
- Right panel: "Pick a role. Break things." + the **AchievementsBoard** (4 × 2; 3 unlocked shown on canvas). Achievements and triggers are in the design-system component.
- Hidden: bump the floating letters; `#debug` lil-gui; pollen (landing); 404 tray.

### 4b. More from Bruno's portfolio (v1.4)
Bruno's 2025 portfolio keeps visitors playing with shared counters, a daily leaderboard, achievements from easy to cryptic with a completion time, a joke cookie stand, and one UI click sound pitched down on close. HerbProof's versions:
- **Story-mode leaderboard.** Time from stop 1 to stop 9 is recorded (only if all 9 were done, not skipped). Top 10 shown on a signpost at the forest hut, resets daily at 00:00 IST; names are the visitor's chosen 3-letter initials (no account needed). Table `story_runs(id, initials, ms, day)`; insert is rate-limited per IP.
- **Achievement completion time.** The AchievementsBoard shows "all 8 in 14 min 32 s" once complete; two of the eight are cryptic (hint text only: "Some lots are made of other lots" → merge 3+ inputs; "Nothing is lost if it's named" → a process with every loss category used).
- **The cookie jar.** A small jar on the mill's counter: "We don't use tracking cookies. Have one anyway?" Clicking it eats a cookie (crumb particles) and increments a global counter shown above the jar ("2,184 cookies eaten"). One row in `site_counters`.
- **Respawn.** Falling off the planet edge in Free roam (dragging the courier off) respawns it at the hut with a soft pop and the toast "The courier is fine. The lot is fine."
- **Sound.** One click sample everywhere (MI-30); playbackRate 0.85 on close.

### 4c. Walkthrough rules carried from Messenger (v1.4)
- No arrows, no modal tutorials: guidance comes only from characters (StoryBubbles) and the target's soft lime halo.
- Your pace: a stop never times out; "Next stop" can skip; the Story can be left and resumed from the same stop (`user.tour_step`).
- Follow camera: the planet rotates to keep the courier and the active station in frame (lerp .06); the user can drag to look around and it eases back after 3 s idle.
- Positional sound (opt-in): each station has a quiet ambient loop (forest birds, mill hum, lab fridge, factory fans) panned by its screen position; the active station is 6 dB louder.

## 5. Reset, states, responsive
- Reset: confirm dialog (shared sandbox warning), success toast "Sandbox reset. The lead is high again.", rate limit 2 min with countdown.
- Cold API: rail and panels skeleton; banner "Waking the server. Free tier, about a minute. Worth it." Planet still renders.
- WebGL off / Lite / reduced motion: planet poster + the same bubbles anchored to fixed positions; rail and panels unchanged.
- < 1024: viewport on top (60vh), panel below; < 768: bubbles become a bottom sheet.

## Verification checklist
- [ ] Mode tabs (Story / Free roam) with URL `?mode=` and HUD viewport.
- [ ] Nine stops with exact copy, characters, tasks and deep links; rail reflects progress; Back / Next.
- [ ] Completing the real command advances the courier and ticks the task.
- [ ] Free roam signposts, role card, achievements board.
- [ ] Both themes; reset + cold start + Lite fallbacks.

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Story-mode stops: the NPC speech bubble pops (scale .92 → 1, spring) next to its target; the target gets a soft lime halo (box-shadow 0 → 8 px, 400 ms). No arrows (Messenger rule).
- Stop complete → MI-21 achievement; the stop counter rolls (MI-02); progress dots fill left→right.
- Free roam: achievements panel slides from the right (240 ms); unlocked badges flip (rotateY 180°, 400 ms).
- Entering/leaving the sandbox: MI-19 resin wipe.
- 404 physics tray (Bruno): items drop with gravity (Matter.js), bounce twice, draggable; reduced motion = static stack.
