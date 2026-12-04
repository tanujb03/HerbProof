# 31 · System states + 404 tray

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `SystemStates.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-SystemStates). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | all |
| Tech | 404 tray: R3F + @react-three/rapier |

## App states
Empty (herbarium sketch + one action), Loading skeleton (shape-matched), Error (code + copy), 403, Cold start ("Waking the server. Free tier, about a minute. Worth it." + timer + bar), in-app 404.

## Public 404 (Bruno)
Physics tray: extruded "404" letters and 4 resin blocks fall onto a tray; drag/throw; knocking all letters off unlocks "Gravity checks out". Copy: "This specimen wandered off." + two buttons. Reduced motion: static arrangement.

## Verification checklist
- [ ] Six app states
- [ ] Public 404 tray + achievement
- [ ] Cold-start copy verbatim

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Loading: MI-26 skeletons. Empty states: the illustration draws its strokes (600 ms) then the copy focuses in.
- Error: the error code glitches once (MI-11) then holds. Offline banner slides down 240 ms; reconnect = lime flash and slide up.
- 404: Bruno physics tray (see 02-sandbox).
