---
description: Verify a built screen against the HerbProof Screens canvas and the design system (verification only)
argument-hint: <route> <ArtboardName>  e.g. /app/lots Lots
---
Verify the screen at route `$1` against artboard `$2` on the Claude Design canvas **HerbProof Screens** (https://claude.ai/artifact/E2EKEkMsVzFcnZrJrosQCw). The behaviour spec mirror is in `docs/design/screens/`.

1. Start the apps if they aren't running (`pnpm dev`). Sign in to the sandbox as the role the screen needs.
2. With Playwright (`pnpm exec playwright` or a quick script in `scripts/`), screenshot `$1` at 1440×900 and 390×844, in `data-theme="light"` and `"dark"`. Save the shots to `artifacts/verify/` (gitignored).
3. Compare against the artboard (open the canvas link if your tools allow; otherwise use the spec text and the design-system tokens). Check:
   - layout regions and order; copy is verbatim; tokens are used (no raw colours);
   - states (empty, loading, error) reachable;
   - keyboard focus order and visible focus; contrast of muted text;
   - Devanagari strings fit (switch the locale to हि and म).
4. Run axe on the route (both themes): 0 serious or critical.
5. Fix what you can now. List the rest under `docs/progress.md` → Design drift as `route · artboard · difference · reason`.
Never change tokens or specs to make a screen "match". The canvas and the prompt are the reference.
