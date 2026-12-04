# 00b · App shell in dark mode + Follow-the-lot tour

> Visual source of truth: Claude Design canvas **HerbProof Screens**, artboard `MyWorkDark.dc.html` (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw#artboard-MyWorkDark). This file is the behaviour spec. Prompts embed both; use the canvas and this file for verification only.

| Field | Value |
|---|---|
| Theme | dark (night lab) |
| Roles | all |
| Tech | `data-theme` on `<html>`; tour state in profile |

## Dark mode
Same layout as 00; tokens only: canvas #14160F, cards #1C1F16, borders #383D2E, text #EDEBE3, muted #B3B5A6, sidebar #0F110B. Status badges use their dark token values. No pure black anywhere.

## Follow-the-lot tour
Sandbox users get a 9-step tour mirroring Story mode (Asha → Sunil ×3 → Meera → Ravi → Dr Iyer → Meera → Farah). Each step: TourCoachMark anchored to the real control (lime ring, dimmed rest), Kalam hint, Next disabled until the real command succeeds (listen on the command bus). Progress persists; Skip tour; restart in Settings and Help.

## Verification checklist
- [ ] Dark tokens only, no #000
- [ ] Tour steps listen for real commands
- [ ] Persisted progress + restart

## Motion (v1.4)
Ids refer to the micro-interaction catalogue in design-system.md §5.3. Every item has the catalogue's reduced-motion fallback.

- Theme switch is MI-32 (circular reveal from the toggle). Tokens swap in one frame inside the transition; no per-component colour tweens.
- Under reduced motion: instant swap.
