# CLAUDE.md — HerbProof (repository root)

You are building **HerbProof**: multi-tenant lot traceability and lab QA for Ayurvedic raw materials, with a Copilot that has the same permissions as its user. It's a portfolio project that must ship as a **finished product**, not a demo.

## Read before any work
1. `docs/SDD.md`, the system design. Its section numbers are the vocabulary for everything.
2. `docs/promptbook/00-README.md`, then the chapter that holds the prompt you were given.
3. `docs/progress.md`: what's done, deviations, design drift.
4. The app-level `CLAUDE.md` of the app you'll touch (`apps/api/CLAUDE.md` or `apps/web/CLAUDE.md`).

## How work is driven
- Work comes as promptbook prompts (`P00`…`P98`). Run `/run-prompt Pxx` or follow a pasted prompt **exactly**. Don't start the next prompt on your own.
- A prompt is done when its Acceptance passes, `pnpm lint && pnpm typecheck && pnpm test` is green, and `docs/progress.md` has an entry. Commit with the prompt's message.
- If reality differs from the prompt (an API changed, a limit moved), write it in `docs/progress.md` → **Deviations**, choose the smallest change that keeps R1–R15, and say so in your summary.

## Non-negotiables
- **Free tier only.** No paid API, subscription, card-required service or metered plan. Ask the user before adding any external service.
- **Rules R1–R15 (SDD §11) are never weakened.** Each rule's tests exist before the feature counts as done.
- Every write is a **command** (`defineCommand`), every read a **query** (`defineQuery`). No ad-hoc routes (exceptions: auth, copilotkit runtime, copilot confirm, health/ready, public).
- Quantities are **integer grams** (`bigint`) end to end. Never floats.
- The Copilot can **never** execute RESERVED commands (sign, decide, approve, recall, release/reject quarantine). It prepares a prefilled screen instead. WRITEs need the server-held HMAC confirmation token. The model never sees the token.
- Sandbox data is synthetic and labelled. Never claim HerbProof proves authenticity, potency or safety.
- No secrets in git. `.env` is local only; `.env.example` documents every variable.

## Design and UI
- Visual sources of truth (use them **for verification only**; the prompts contain the full details):
  - Design system **HerbProof Specimen**: https://claude.ai/artifact/SyDuNrqDSVLaY2ThzdQqNY (mirror: `docs/design/design-system.md`, `docs/design/tokens.json`, generated `docs/design/tokens.css`);
  - Screens canvas **HerbProof Screens**: https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw (mirror: `docs/design/screens/*.md`).
- Two themes everywhere: `light` (paper) and `dark` (night lab, the warm `#14160F` family). **Never** `#000`/`#111112` as a background.
- No raw colours in components (lint enforces this). No hard-coded user-facing strings (use `messages/*.json`).
- If the canvas and a prompt disagree, the prompt wins. Log the drift.

## Tooling
- pnpm + Turborepo. Node 24 LTS. Windows host: keep LF line endings (`.gitattributes`); use cross-platform scripts (no bash-only syntax in package.json scripts).
- Check current docs before installing or upgrading CopilotKit, LangGraph, Better Auth, Prisma, Next.js, GSAP, R3F/drei/postprocessing, Rapier, Tone.js. Use the `context7` MCP server (configured in `.mcp.json`) or the official docs, and pin exact versions.
- Commit messages: Conventional Commits with SDD refs, e.g. `feat(lots): submit command [SDD §12.4, R3]`.
- **Commits are authored by the owner only.** The repo-local git `user.name`/`user.email` (set in P00) is the only identity. **Never** add `Co-Authored-By:`, "Generated with", or any tool/AI attribution line to commit messages or PR descriptions. `.claude/settings.json` already disables Claude Code's co-author trailer; don't re-enable it.

## Sessions and quality tools
- **One fresh session per chapter.** The owner starts a new session (or `/clear`) for every chapter. Take context from `docs/progress.md`, the last chapter report in `docs/reports/` and the repo, never from chat history. End every chapter with its report and an updated **"Next session starts here"** note at the bottom of `docs/progress.md`.
- **Subagents** only for wide read-only searches or the end-of-chapter independent review. Never for step-by-step coding.
- **Quality tools** (official Anthropic marketplace: `frontend-design`, `code-review`, `playwright`):
  - **frontend-design** skill before building or restyling any screen. The design system and the screen spec stay the source of truth; the skill only sharpens execution.
  - **playwright** after each screen: open it at **1440** and **390** px wide in **both themes**, screenshot, check against the spec's verification checklist, fix gaps before committing, and attach the screenshots to the chapter report (`docs/reports/assets/chapter-NN/`). Without the plugin, use the repo's pinned `@playwright/test` (`apps/web/e2e`).
  - **code-review** once per chapter on the chapter's diff, before writing the report: fix confirmed findings, list the rest in the report.
  - **/security-review** (when available) on chapters that touch auth, the Copilot, uploads or public endpoints.
- **Disk:** source stays in `D:\Projects\HerbProof`. Heavy re-downloadable things (pnpm store, Turbo/Next caches, Playwright browsers, Lighthouse/Chrome, temp) go where `docs/progress.md` → Environment says. Docker's data stays where it is. Report C: and D: free space at the start and end of heavy steps.

## Commands you'll use
```
pnpm dev                     # web :3000 + api :4000
pnpm test                    # all tests (api needs the test DB on :5433)
pnpm lint && pnpm typecheck
docker compose -f infra/docker-compose.yml up -d
pnpm --filter @herbproof/api exec prisma migrate dev
pnpm --filter @herbproof/api seed
python tools/build-promptbook.py      # after editing promptbook sources or specs
python tools/build-tokens-css.py      # after editing docs/design/tokens.json
```

## End of every session
Append to `docs/progress.md`: date, prompts done, tests status, deviations, design drift, next prompt.
