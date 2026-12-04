# 28 · Settings — `/app/settings/{org,members,partners,profile}`

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `Settings.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-Settings). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | light + dark |
| Roles | ORG_ADMIN (org, members, partners); all (profile) |
| Commands | `org.update`, `member.*`, `partner.*`, profile update |

## Layout
Tabs Organisation / Members / Partners / Profile. Members table with roles and Edit roles; Invite member. Partners: requests in/out, Accept / Revoke. Profile: **Appearance (Light / Dark / System)** saved to `hp.theme` and the profile, Language, Copilot voice replies toggle, Restart the Follow-the-lot tour, and the voice privacy note ("Voice uses your browser's speech engine. Where on-device recognition isn't available, audio is processed by the browser vendor.").

## Verification checklist
- [ ] Appearance switch drives both modes app-wide
- [ ] Tour restart
- [ ] Voice privacy note verbatim

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Toggles: thumb slides 180 ms with spring; track colour `--dur-1`. Saved settings MI-14.
- Danger zone: confirming requires typing the name; the confirm button fills left→right as characters match.
