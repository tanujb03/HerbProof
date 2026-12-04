---
description: Close the working day — tests, progress note, push
---
1. Run `pnpm lint && pnpm typecheck && pnpm test`. If anything is red, fix it or record it as a blocker.
2. Append today's entry to `docs/progress.md` (template at the top of that file): prompts done, tests, deviations, design drift, blockers, next prompt.
3. Compare against SDD §24 for today's date. Say if we're ahead or behind, and which item from the SDD §5 cut order would go first if we're behind.
4. Commit `chore(progress): day N` and push.
