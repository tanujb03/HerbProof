<!-- GENERATED from docs/promptbook/src/00-README.md by tools/build-promptbook.py. Do not edit. -->
# HerbProof Promptbook

> v1.0 · 4 Dec 2026 · For Claude Code, run from the repository root `D:\Projects\HerbProof`.
> Generated from `docs/promptbook/src/*.md` by `python tools/build-promptbook.py`. The build inlines the screen specs and design-system sections into each UI prompt. **Edit the sources, not the generated chapters.**

## How to use this book
1. Run prompts **in order**. Each one names the day it belongs to (SDD §24), what it depends on, and when it is done.
2. Paste one prompt into Claude Code, or run the slash command `/run-prompt P12`. That command reads the prompt from this book and follows it.
3. A prompt is finished only when every **Acceptance** command passes and `docs/progress.md` has a new entry. Then commit with the given message.
4. If a prompt doesn't match reality (a library API changed, a free-tier limit moved), stop and write the difference in `docs/progress.md` under "Deviations". Then make the smallest change that keeps the SDD's rules (R1–R15). Never silently weaken a rule.

## How UI prompts work (read this once)
Every UI prompt carries **everything needed to build the screen inside the prompt itself**:
- exact colours, sizes, copy, states and behaviour;
- the full screen spec, inlined;
- the design-system sections for every component the screen uses, inlined.

Two references exist **for verification only**:
- the Claude Design canvas **HerbProof Screens**: https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw (one artboard per screen, spec notes beside each);
- the Claude Design System **HerbProof Specimen**: https://claude.ai/artifact/SyDuNrqDSVLaY2ThzdQqNY, mirrored in `docs/design/design-system.md` + `docs/design/tokens.json`.

The rule is: **build from the prompt, verify against the references.** When the prompt and a reference disagree, the prompt wins. Record the mismatch in `docs/progress.md` → "Design drift".

## Global rules (apply to every prompt)
- Follow `CLAUDE.md` (root) and the app-level `CLAUDE.md` of the app you touch.
- Every write goes through a command (`defineCommand`), every read through a query (`defineQuery`). There are no ad-hoc routes, except `/api/auth/*`, `/api/copilotkit`, `/api/copilot/confirm/:stepId`, `/api/health`, `/api/ready` and `/api/public/*`.
- Quantities are integer grams end to end. Convert at the edges only (`packages/shared/src/units.ts`).
- Colours, fonts, radii, shadows, durations and easings come **only** from `apps/web/src/styles/tokens.css`. Hex literals in components fail lint (P50 adds the rule).
- All user-visible strings go in `apps/web/src/messages/{en,hi,mr}.json`. Codes, numbers, units and botanical names are never translated.
- Both themes: test every screen in `light` and `dark`. Never use `#000` or `#111112` as a page or section background.
- Before installing CopilotKit, LangGraph, Better Auth, Prisma, Next.js, GSAP, R3F, drei, postprocessing, Rapier or Tone.js: check the current docs with the `context7` MCP server (or the official site), pin the exact version, and note any API difference in the relevant ADR.
- Before finishing: `pnpm lint && pnpm typecheck && pnpm test`. If the prompt touched the web app, also run `pnpm --filter web build`.

## Prompt anatomy
```
### Pxx · Title
When · SDD refs · Depends on
Goal
Read first (verification only)
Do exactly this            ← numbered, minute-level steps
Files                      ← create/modify list
Tests
Acceptance                 ← commands + observable checks
Do not
Commit                     ← conventional commit with SDD refs
```

## Chapters
| # | Chapter | Prompts | Days |
|---|---|---|---|
| 01 | Setup | P00–P05 | 10 Dec |
| 02 | Core platform | P10–P14 | 11–12 Dec |
| 03 | Catalog, sites, lots, evidence | P20–P23 | 13–14 Dec |
| 04 | Operations, transfers, isolation | P30–P32 | 15–16 Dec |
| 05 | Lab | P40–P42 | 18–21 Dec |
| 06 | QA, lineage, recall, passport, My Work | P45–P47 | 22–24 Dec |
| 07 | Sandbox | P48 | 25 Dec |
| 08 | UI foundation | P50–P56, P56b | 14 Dec onward (before the first UI screen) |
| 09 | UI screens | P57–P73 | with each backend milestone |
| 10 | Copilot (visible agent: floating bar + UI actuator) | P74–P79 | 27–31 Dec |
| 11 | Voice, task log, evals | P80–P82 | 1–5 Jan |
| 12 | Showpieces (3D, walkthroughs, dark-mode pass) | P85–P92 | 6–12 Jan |
| 13 | Hardening and ship | P95–P98 | 12–15 Jan |

The UI foundation (chapter 08) runs on **14 Dec**, before P61. From then on, each screen prompt runs on the day its backend lands (the "When" line in each prompt).
