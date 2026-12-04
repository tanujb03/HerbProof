# 30 · Copilot: a floating bar that drives the real UI  (v1.3)

> Visual source of truth: Claude Design canvas **HerbProof Screens**, page *Copilot + states*, artboards `CopilotPanel` (bar states + full view) and `CopilotAgent` (the agent filling New lot on screen). This file is the behaviour spec; use both for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | all signed-in users (the agent has exactly the user's permissions) |
| Tech | CopilotKit v2 (headless hooks) + LangGraph agent (server) + **UI actuator** (client): ghost cursor, element registry, action queue |

## 1. The idea
The Copilot doesn't call the API behind your back. It **operates the same screens you use**, in front of you:
- it navigates;
- it opens forms;
- it types into fields (visibly, character by character at 1×);
- it picks options;
- it scrolls the target into view;
- it highlights what it reads;
- it parks the cursor on the button that would write.

You watch, stop it, or take over at any moment. Reads (answers, traces, "what needs me today") still use queries; the agent then **shows** the answer by navigating and highlighting.

## 2. Floating bar (default surface)
- Bottom-centre of every `/app` screen. 680 px max width; 56 px tall; pill radius; `bg-card` with a `border` and shadow-3 (dark: border only). Sticky 20 px above the viewport bottom; it never covers a focused input (it lifts by the input height when needed). On mobile it docks full-width above the bottom nav.
- Parts, left → right:
  - the orb (40 px ink circle, lime mic; activation ring while listening or running);
  - the input ("Ask HerbProof, or say what you did…") **or** the run status;
  - a `⌘J` keycap;
  - the expand button `⤢`.
- ⌘J focuses it; Esc stops a run; `⤢` opens the full view.

## 3. Bar states (exactly eight, plus the full view)
| # | State | Content | Actions |
|---|---|---|---|
| 1 | Idle | placeholder input | Enter sends; hold mic to talk |
| 2 | Listening | waveform + live partial transcript + language label `हिन्दी · on-device` | release to send |
| 3 | Running | current step sentence ("Filling “Quantity” with 120 kg"), `step 4 / 8`, a thin progress bar (#9DBF00), speed `1× · 2× · ⚡instant`, **Stop · Esc** | Stop; any click/key on the page = take over |
| 4 | Waiting for your OK (WRITE) | "Ready to click **Submit lot**…" | Stop · **Confirm click** (accent) |
| 5 | Your call (RESERVED) | "I filled the sign-off for TO-…; signing is yours; I won't press it." | Show me |
| 6 | Done | ✓ receipt (code, steps, duration) | Undo draft (DRAFT only) · Open record |
| 7 | You took over | "Stopped at step n. Your edits stay. Say “continue” to resume." | Continue |
| 8 | Quota | "Paused until 05:30 IST (free tier). Everything else works." | — |

## 4. On-screen actuation (artboard `CopilotAgent`)
- **Ghost cursor:** a 22 px ink arrow with a lime outline and a lime name tag ("Copilot · typing"). It moves along an eased curve (`--ease-in-out`, 280–600 ms by distance, ÷2 at 2×, teleport at ⚡). It never covers the element's label.
- **Touched element:** a 2 px lime ring + `--dur-2` fade. Completed fields show a small ✓ beside the label for the rest of the run.
- **Typing:** 28 ms/char at 1× (14 ms at 2×; instant at ⚡). It uses the real input events, so validation, MassBalanceBar and autosave react exactly as for a human.
- **Run card** (right of the form, sticky, lime-outlined): `COPILOT IS WORKING · n / N`, timer, the user's utterance (original language), a step list (✓ done, ● current, ○ todo), Stop · Esc, Take over, and the line "Click anywhere in the form to take over. Nothing is submitted without your confirm."
- **Confirm chip (WRITE):** anchored above the real submit button. "Click “Submit lot”?" + the readback (structured + spelled out) + Stop / Edit / **Confirm click**. Focus starts on Edit; Enter does nothing on its own. **Confirm click** calls `POST /api/copilot/confirm/:stepId` (mints the HMAC token server-side), then the actuator clicks the button. The form's `apiCommand` call carries `via: COPILOT` + stepId; the runner verifies the token (R14).
- **RESERVED:** the actuator fills the human-only screen (prefill), parks the cursor 24 px left of the button, and shows state 5. It never dispatches a click on a RESERVED control. This is enforced client-side: the actuator refuses targets whose `data-copilot-tier="RESERVED"`. It is also enforced server-side: a `via: COPILOT` RESERVED command → `E_RESERVED_HUMAN_ONLY`.
- **Take over:** any `pointerdown` or `keydown` from the user (not synthetic) aborts the queue within one frame. The run moves to state 7, with no partial submit.
- **Out-of-view targets:** smooth-scroll into view first (Lenis is not used in `/app`; native `scrollIntoView({ block: 'center' })`).

## 5. Full view (⤢)
A right sheet 520 px (full screen < 1024 px):
- header: Copilot, language switch, speed, collapse `⤡`;
- the thread (user bubbles in olive, assistant text);
- a **Run card** per run with every step and its result;
- the confirm card when waiting;
- suggestions;
- the input + orb.
While the agent drives the page, the full view auto-collapses to the bar so you can see the screen. It reopens when the run ends, if it was open.

## 6. States outside the bar
- Not permitted → the agent says which role is missing; it never navigates to a screen you can't use.
- Error → the screen shows the real form error (the agent saw it too) and the bar says what failed + two fixes.

## Verification checklist
- [ ] The bar is on every `/app` screen; ⌘J, Esc and ⤢ work; mobile docking.
- [ ] Eight bar states + the full view match `CopilotPanel`.
- [ ] Ghost cursor, lime ring, visible typing, run card and confirm chip match `CopilotAgent`.
- [ ] A user click or key aborts within one frame; no partial submit.
- [ ] The confirm click mints the token server-side; the model never sees it; RESERVED controls can't be clicked by the actuator.
- [ ] Speed 1× / 2× / ⚡ respected; reduced motion → ⚡ (no cursor travel animation, rings only).

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Bar ↔ full view: the bar morphs into the 520 px sheet with a shared-element transition (Motion `layoutId`, 300 ms `--ease-in-out`); messages fade in after the frame settles.
- Streaming text: tokens appear with a 120 ms fade, no typewriter cursor; tool-call chips scramble their labels (MI-01).
- Acting on the UI: ghost cursor MI-24; each targeted element gets a 1 px lime outline that draws around it (clip-path, 200 ms) before the click; "confirm click" chip pulses once (MI-22 variant in lime).
- Listening: MI-25 + a 5-bar waveform driven by mic level. Take-over: cursor fades 120 ms and a "You're in control" toast (MI-20).
