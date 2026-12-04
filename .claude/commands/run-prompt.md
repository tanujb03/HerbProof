---
description: Run one promptbook prompt exactly (e.g. /run-prompt P30)
argument-hint: <prompt id, e.g. P30>
---
You are executing promptbook prompt **$ARGUMENTS** for HerbProof.

1. Find the heading `### $ARGUMENTS ·` in `docs/promptbook/*.md` (the generated chapters, not `src/`). Read the whole prompt, including every inlined spec block.
2. Read the documents it lists under "Read first". Treat canvas and design-system links as **verification only**.
3. Check its "Depends on" prompts are recorded as done in `docs/progress.md`. If one isn't, stop and tell me.
4. Do the steps **in order**. Don't skip, merge or reorder steps, and don't add scope.
5. Run every Acceptance command and check, then `pnpm lint && pnpm typecheck && pnpm test` (and `pnpm --filter @herbproof/web build` if web changed).
6. For UI prompts, run `/verify-ui` for each artboard named in the prompt.
7. Append to `docs/progress.md`: prompt id, what changed, test results, deviations, design drift.
8. Commit with the prompt's exact commit message.
9. Reply with a 5-line summary: done or not, tests, deviations, drift, next prompt id.
