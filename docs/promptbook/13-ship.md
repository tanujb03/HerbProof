<!-- GENERATED from docs/promptbook/src/13-ship.md by tools/build-promptbook.py. Do not edit. -->
# Chapter 13 · Hardening and ship (12–15 Jan)

### P95 · Security hardening
**When:** 12 Jan · **SDD:** §17 · **Depends on:** all features
1. helmet CSP for the API (JSON only: `default-src 'none'`). Next.js CSP via middleware with a nonce: `script-src 'self' 'nonce-…' 'strict-dynamic'`, `style-src 'self' 'unsafe-inline'` (Tailwind runtime), `font-src 'self'`, `img-src 'self' data: blob:`, `connect-src 'self'`, `frame-ancestors 'none'`, `worker-src 'self' blob:` (three/postprocessing workers if any).
2. Rate limits as SDD §17. Body size limits. Disable `x-powered-by`.
3. Re-run the isolation matrix and the Copilot safety evals; `pnpm audit --prod` clean of high/critical.
4. Write `docs/security.md`: a threat model table (assets, threats, mitigations, tests) covering CSRF, IDOR, prompt injection, confirmation forgery, file upload, quota abuse and sandbox abuse.
**Commit:** `chore(security): CSP, limits, audit, threat model [SDD §17]`

### P96 · The Paper, README, ADRs, demo script
**When:** 13 Jan · **Depends on:** P82, P95
1. `docs/paper/abstract.md`: a 120-word abstract. It covers: integer-gram mass-conserving lineage, partial disposition as child lots, segregation of duties, recall impact via recursive CTE, a Copilot with permission parity and HMAC-confirmed writes, and the evaluation results from `evals/reports/latest.json`. State honestly that the study uses synthetic data.
2. README (first screen order):
   - one-line pitch;
   - an animated GIF of the recall moment (record it with Playwright);
   - "Try the sandbox" link;
   - what's real vs synthetic;
   - architecture diagram (Mermaid);
   - rules R1–R15 table;
   - Copilot safety design;
   - evals table;
   - the free-tier note (cold start);
   - tech stack;
   - local setup;
   - tests.
3. Finish ADRs 0001–0010 (Status: Accepted, with dates and context).
4. `docs/demo-script.md`: a 2–3 minute video script (00:00 landing hero → 00:20 story scenes → 00:45 sandbox Story mode stop 5–8 in the app → 01:40 trace + raise investigation → 02:00 Copilot in Hindi with confirm and refusal → 02:30 passport on a phone → 02:45 close).
**Commit:** `docs: paper abstract, README, ADRs, demo script`

### P97 · End-to-end, accessibility, performance gates
**When:** 13 Jan · **SDD:** §20, §3.3 · **Depends on:** P96
1. Playwright suites: `sandbox-story.spec.ts` (the full 9-stop story through the UI), `auth.spec.ts`, `invite.spec.ts`, `copilot.spec.ts` (fixture provider), `tour.spec.ts`, `passport.spec.ts`, `voice-disabled.spec.ts` (Firefox project).
2. `@axe-core/playwright` on landing, sandbox, my work, lot detail, trace, passport, both themes: 0 serious/critical.
3. Lighthouse CI (`@lhci/cli`) on `/` (Performance ≥ 80, Accessibility ≥ 95) and `/p/<slug>` (≥ 90/95). Add the job to `ci.yml` for `main`.
4. `autocannon` sanity (SDD §18): p95 for `lot.list` and `lineage.trace` recorded in the README.
**Commit:** `test: e2e suites, axe, lighthouse gates [SDD §20]`

### P98 · Release v1.0
**When:** 14 Jan · **SDD:** §22 release checklist
1. Run every item of the release checklist (migrations, sandbox reset, evals report, Lighthouse, README, video link).
2. Tag `v1.0.0`; GitHub release notes generated from `docs/progress.md`.
3. Write `docs/progress.md` → "Retrospective": what shipped, what was cut (per SDD §5 cut order), known issues.
**Commit:** `chore(release): v1.0.0`
