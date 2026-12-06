# HerbProof — progress log

> One entry per working session, newest at the bottom. Claude Code appends here at the end of every prompt (`/run-prompt`) and every day (`/day-end`).

## Template
```
## YYYY-MM-DD · Day N
Prompts done: P__, P__
Tests: lint ✓ typecheck ✓ unit ✓ integration ✓ (counts)
Deviations: (prompt said X, reality was Y, did Z, rule kept: R_)
Design drift: route · artboard · difference · reason
Blockers:
Next: P__
```

## Environment
Recorded 2026-12-04 (P00). Windows 11, PowerShell + Git Bash.

| Tool | Version | Location / note |
|---|---|---|
| Node | v24.23.0 (LTS) | `D:\Tools\node` (portable zip, SHA-256 verified against nodejs.org SHASUMS256). Old v22.19.0 remains in `C:\Program Files\nodejs` |
| pnpm | 11.29.0 | `D:\Tools\node` (npm global prefix). pnpm 12 ships an unsigned native `pnpm.exe` that Windows Device Guard blocks, so we use the JS build of 11.x |
| git | 2.52.0.windows.1 | |
| Docker | 29.2.1 | |
| gh | logged in as `tanujb03` | |

Git identity (repo-local, the only commit identity): `Tanuj <bhidetanuj@gmail.com>`, GitHub `tanujb03`.
Remote: `origin` = https://github.com/tanujb03/HerbProof (created by the owner; use this repo from now on).

**Node 24 is per-project, not global:** another project on this machine needs the system Node 22, so the system PATH is unchanged. HerbProof gets Node 24 from launchers in `D:\Tools\bin` (on the user PATH; that folder holds no `node.exe`):
- `herbproof`: starts Claude Code in the repo with `D:\Tools\node` first in PATH, for that window only;
- `herbproof-shell`: opens a PowerShell in the repo with the same PATH, for running `pnpm` yourself.

A window opened any other way still has Node 22. P01's `engines.node >=24` guard makes pnpm refuse to run there.

## My understanding
- **What it is:** HerbProof is a multi-tenant web platform for Ayurvedic raw-material supply chains. It binds every lab result to the exact physical lot through merges, processing and splits with exact integer-gram mass balance, traces a failed lot to its sources and sister lots in one click, and offers a Copilot (EN/HI/MR, text + voice) that acts through the same permission-checked command registry as the UI.
- **Constraint 1, free tier only:** ₹0 running cost (Vercel Hobby, Render free, Neon free, Gemini free). No paid, card-required or metered services; ask before adding any external service.
- **Constraint 2, finished product:** a self-serve product (sign-up → org → invite → partner → full flow) with both themes, i18n, empty/error states and tests, not a demo or hackathon prototype.
- **Constraint 3, Copilot as specified:** a visible agent with the same permissions as its user. It confirms every WRITE with a server-held HMAC token the model never sees and only prepares RESERVED actions (sign, decide, approve, recall, release/reject quarantine), never executes them. Constraint 4, deadline: v0.9 product + text Copilot by **31 Dec 2026**; v1.0 (voice, evals, showpieces, README, video) by **15 Jan 2027**, hard stop.
- **Rules R1–R15:** R1 no over-consumption (locked, usable, held inputs) · R2 exact mass balance · R3 no in-place updates of submitted/signed/decided records · R4 signer ≠ submitter · R5 disposition allocations sum to the reviewed qty · R6 unusable lots can't be inputs/dispatched/sampled · R7 one audit event per affected entity in the same tx · R8 idempotency · R9 evaluation uses the pinned spec version, missing REQUIRED = MISSING · R10 Copilot tools filtered by user roles · R11 RESERVED rejected via Copilot · R12 tenant isolation · R13 lot creator/submitter can't decide its QA disposition · R14 Copilot WRITE needs a valid single-use confirmation token · R15 cross-org effects limited to investigation flags and notifications.

## Deviations
- **P00 · Date:** the plan puts Day 1 on 10 Dec; work actually started on 2026-12-04, so the Day 1 entry uses the real date. No rule affected.
- **P00 · Node/pnpm install:** Node 24 installed as a portable zip in `D:\Tools\node` (owner asked for D:). pnpm pinned to 11.29.0 instead of latest 12.x because Device Guard blocks pnpm 12's unsigned native binary. No rule affected.
- **P00 · Git:** the repo, `origin` remote and an "Initial commit" already existed (made by the owner), so no `git init`/`gh repo create`. The P00 commit sits on top of the owner's initial commit. No rule affected.
- **P00 · Attribution setting:** `includeCoAuthoredBy` is deprecated in current Claude Code. `.claude/settings.json` (and the `setup/` reference copy) now also sets `"attribution": { "commit": "", "pr": "" }`.
- **P01 · TypeScript:** pinned `typescript@6.0.3`, not npm `latest` (7.0.2). typescript-eslint 8.74 supports TS `<6.1.0`, and TS 7 is the native Go compiler (unsigned-binary risk under Device Guard). Revisit when typescript-eslint supports 7. No rule affected.
- **P01 · Git hooks:** `lefthook` replaced by `simple-git-hooks` (pure JS). Device Guard blocks lefthook's unsigned native `lefthook.exe` (spawn UNKNOWN). Same hooks as the prompt: pre-commit `pnpm lint-staged` (eslint --fix + prettier on staged files), pre-push `pnpm typecheck`. Config lives in root `package.json` (`simple-git-hooks`), installed by the `prepare` script. No `lefthook.yml`. No rule affected.
- **P01 · pnpm 11 build scripts:** pnpm 11 blocks dependency install scripts by default. Only `simple-git-hooks` is allowed (`allowBuilds` in `pnpm-workspace.yaml`).
- **P01 · Root ESLint:** added root `eslint.config.js` (reuses `base`) and root `eslint` devDependency so lint-staged can lint files in packages without their own config (e.g. `packages/eslint-config`). Root `package.json` is `"type": "module"` for it.
- **P01 · Prettier ignore:** `docs/`, `setup/`, `tools/`, `.claude/` and the CLAUDE.md files are owner-authored or generated, so Prettier never reformats them.
- **P01 · `quintalToGrams`:** accepts up to 5 decimals (1 quintal = 100,000 g, so 5 decimals is still whole grams). The prompt didn't specify a limit.
- **P02 · Loading `.env`:** the prompt's `dev` script (`tsx watch src/main.ts`) loads no env file. `env.ts` loads the repo-root `.env` with Node's built-in `process.loadEnvFile` when it exists; real environment variables win (Render sets them, so no file is needed in prod). No new dependency.
- **P02 · Env strictness:** `BETTER_AUTH_SECRET` and `COPILOT_CONFIRM_SECRET` are required (≥ 32 chars) only when `NODE_ENV=production`; in dev they stay optional until P11/P76 use them. `S3_*` are required only when `STORAGE_DRIVER=s3`; `LLM_FALLBACK_API_KEY` only when `LLM_FALLBACK` is set. `LLM_MODEL` and `DATABASE_URL_TEST` (from `.env.example`) are also in the schema.
- **P02 · Error status map:** SDD §12.3 gives codes but not statuses. Mapping (only statuses allowed by §12.2): 400 validation; 401 unauthenticated; 403 forbidden, not-holder, SoD, reserved, confirmation required/invalid; 404 not found; 409 version conflict, idempotency mismatch; 422 qty, mass balance, lot not usable, partner required, spec not approved, disposition sum; 429 rate limit, Copilot quota; 500 `E_INTERNAL` (new, as the prompt asks). Malformed/oversized JSON → `E_VALIDATION` 400.
- **P02 · `cors`:** installed as a devDependency (the prompt says dev only, unused in prod); not wired yet, since same-origin rewrites make it unnecessary.
- **P02 · pnpm build scripts:** `esbuild` (tsx's compiler) added to `allowBuilds`; its postinstall only checks its binary, which Device Guard allows.
- **P03 · Dev DB port:** a native PostgreSQL 18 Windows service (`postgresql-x64-18`, another project) already owns host port 5432. The Docker `db` service maps host **5434** → container 5432; `.env.example` and the local `.env` use `localhost:5434`. The test DB stays on 5433. The PG18 service is untouched.
- **P03 · Prisma version:** npm `latest` for `prisma` is `8.0.0-rc.40`; the SDD specifies Prisma 7, so all Prisma packages are pinned to **7.10.1**. Prisma 7 removed `--skip-seed`/`--skip-generate` and no longer seeds or generates on `migrate dev`/`reset`.
- **P03 · Test DB reset (owner decision 2026-12-04):** Prisma 7 refuses `prisma migrate reset` from AI agents without per-run consent. The owner chose "drop + deploy": `test/globalSetup.ts` drops and recreates the `public` schema of the **:5433 test DB only** (`assertTestDatabase` refuses any other port), then runs `prisma migrate deploy`. Same result as reset. Per-file truncation lives in `test/setup.ts` (vitest `setupFiles`); test files run serially (`fileParallelism: false`) because they share one DB.
- **P03 · Generated client:** the `prisma-client` generator writes to `apps/api/src/generated/prisma` (gitignored, ESLint/Prettier-ignored). A Turborepo `generate` task (`prisma generate`) runs before `build`, `dev`, `lint`, `typecheck` and `test`, so a fresh clone or CI works.
- **P03 · Shutdown:** `prisma.ts` exports `disconnectPrisma()`; `main.ts` calls it after `server.close()` on SIGTERM/SIGINT (one shutdown path, not a second signal handler).
- **P03 · pnpm build scripts:** `prisma` and `@prisma/engines` added to `allowBuilds` (engine download). Device Guard allows `schema-engine-windows.exe`.
- **P04 · create-next-app defaults:** Next 16.5's scaffold now defaults to Cache Components, React Compiler, `AGENTS.md` and agent feedback. All four were turned off (`--no-*`) because the prompt doesn't ask for them; `next.config.ts` also sets `agentRules: false` and `experimental.agentUpgrade: false` so `next dev` doesn't write `AGENTS.md` (agent guidance lives in CLAUDE.md). Turbopack is kept: the build passes.
- **P04 · Posters:** `apps/web/public/posters/*.webp` (setup kit) were set aside with CLAUDE.md during scaffolding and restored unchanged. The scaffold's boilerplate SVGs, README and nested `pnpm-workspace.yaml` were removed (its `sharp`/`unrs-resolver` build denials moved to the root file, plus `@parcel/watcher` and `@swc/core`, whose prebuilt binaries come as optional deps).
- **P04 · i18n layout:** `localePrefix: 'as-needed'` needs a `[locale]` route segment, so the app lives under `src/app/[locale]/` (root layout there; no `src/app/layout.tsx`), with `src/proxy.ts` (Next 16 name for middleware). next-intl 4.16 deprecates `setRequestLocale`/`requestLocale`; `request.ts` reads the locale with `next/root-params` per the current docs. Messages live in `src/messages/{en,hi,mr}.json` (apps/web/CLAUDE.md path) and are typed via `AppConfig`.
- **P04 · Root `.env` for web:** Next only reads `.env*` in `apps/web`; `next.config.ts` loads the repo-root `.env` with `process.loadEnvFile` (real env wins), so `API_ORIGIN` has one home. Fallback `http://localhost:4000`.
- **P04 · globals.css:** the scaffold's raw colours (incl. a `#0a0a0a` dark background) were removed; only `@import 'tailwindcss'` remains until P50 brings tokens.
- **P04 · API `dev` script:** `tsx watch` started but never ran the server under Turborepo on Windows (works when run alone). Replaced with Node 24's built-in watcher using tsx as the loader: `node --watch --watch-preserve-output --import tsx src/main.ts`. Same behaviour.
- **P04 · ESLint:** `eslint-config-next` from the scaffold replaced by `@herbproof/eslint-config/next` (step 6). The shared config now treats `@/…` and `@herbproof/…` as internal imports for ordering.
- **P04 · Windows dev servers:** stopping `pnpm dev` from a background task leaves the Next/API child processes listening; they must be ended by PID (checked as ours first).
- **P05 · Render build command:** two additions to the prompt's command: `pnpm install --frozen-lockfile --prod=false` (Render's `NODE_ENV=production` would otherwise skip devDependencies, and `prisma`/`tsc` are dev deps), and `pnpm --filter @herbproof/api generate` before `build` (a filtered build bypasses Turborepo's `generate` task). Region `singapore` (closest free region to India). Non-secret vars (`NODE_ENV`, `LLM_PRIMARY`, `STORAGE_DRIVER`, `SANDBOX_ENABLED`, `LOG_LEVEL`) have values; every other §21 variable is `sync: false`. `PORT` comes from Render.
- **P05 · CI database:** the Postgres 16 service is published on **5433**, because the test harness only accepts the :5433 test DB. `DATABASE_URL` points there too (Prisma's config needs it for `generate`/`migrate deploy`).
- **P05 · Action versions:** `actions/checkout@v7`, `pnpm/action-setup@v6` (pnpm version from `packageManager`), `actions/setup-node@v7` (`node-version-file: .nvmrc`, pnpm cache).
- **P05 · Turborepo strict env mode:** CI hid `DATABASE_URL` from `prisma generate` (worked locally only because Prisma's config loads the root `.env`). `turbo.json` now declares `passThroughEnv` for `generate` (`DATABASE_URL`) and `test` (`DATABASE_URL`, `DATABASE_URL_TEST`), and `env` for `build` (`API_ORIGIN`, `NEXT_PUBLIC_*`, which are part of the web build's cache key).
- **P05 · Web lint:** typed lint needs Next's generated route types (`LayoutProps`, `next/root-params`), which don't exist on a clean checkout. The web `lint` script is now `next typegen && eslint .` (as `typecheck` already was).
- **P10 · Identity tables now:** domain tables reference `user`, so `User`/`Session`/`Account`/`Verification` are defined in P10, matching Better Auth's core Prisma schema field-for-field (checked via context7) plus the SDD extras `locale`, `voice_enabled`, `theme`, `tour_step`. Ids are `uuid` (P11 sets Better Auth's `generateId` to uuidv7). P11's schema generation should then be a no-op merge.
- **P10 · Enums beyond the prompt's list:** `MembershipStatus` (ACTIVE/SUSPENDED) and `PartnerLinkStatus` (PENDING/ACTIVE/REVOKED) are SDD §9.2 column types missing from the list. `user.locale`/`user.theme`/`copilot_thread.locale` stay `text` (Better Auth additional fields) with CHECK constraints.
- **P10 · Column types:** all timestamps `timestamptz(6)` (SDD §9.1; Prisma's default is `timestamp(3)`); lab values and limits `numeric(24,8)`; lat/lng `numeric(9,6)`; `operation.process_steps` is `ProcessStep[] DEFAULT '{}'` (Prisma scalar lists can't be NULL; empty = none). Human `code` columns are `UNIQUE`. Extra lookup indexes for FKs and queues (e.g. `transfer(to_org_id,status)`, `test_order(lab_org_id,status)`).
- **P10 · Foreign keys:** every reference is a real FK except polymorphic ids (`evidence.linked_id`, `notification.entity_id`, `audit_event.*`). `audit_event` has no FKs so it can outlive anything it mentions (user anonymisation, SDD §17).
- **P10 · Extra guards (R3):** besides the prompt's triggers, `result` rows are frozen once their result set is SIGNED/SUPERSEDED (insert/update/delete), SUPERSEDED is terminal, and SIGNED/SUPERSEDED result sets can't be deleted. The SIGNED → SUPERSEDED transition allows only `status` and `row_version` to change.
- **P10 · Follow-up migration `guard_errcodes`:** the guards first raised SQLSTATE 23001 (`restrict_violation`), which Prisma reports as P2003 "Foreign key constraint violated". A second migration redefines the functions with the default P0001; Prisma then reports `Database error. Code: P0001. Message: …`. (The domain migration was already applied locally, so it wasn't edited.)
- **P10 · TRUNCATE gap (for P95):** the append-only trigger is row-level, so `TRUNCATE audit_event` is not blocked (tests rely on truncation between files). P95 should revoke `TRUNCATE` (and DDL) from the production app role. **P95 plan (owner, 5 Dec):** the app connects with a separate least-privilege Postgres role (no `TRUNCATE`/DDL on `audit_event`) through `DATABASE_URL`; migrations keep the owner role through `DIRECT_URL`.
- **P10/P11 · CI lint ordering:** the P10 push failed CI lint: on a clean checkout, typed lint of `apps/api` ran before `@herbproof/shared` was built, so its types were unresolved. `turbo.json` `lint` now depends on `^build` (as `typecheck` does). Fixed in the P11 commit.
- **P11 · Better Auth CLI:** `@better-auth/cli` is replaced by the `auth` CLI in Better Auth ≥ 1.5. Ran `pnpm dlx auth@1.7.29 generate --config src/auth/betterAuth.ts`; its identity models match P10's field for field (ours are stricter: `timestamptz`, `uuid` ids, NOT NULL `locale`/`voice_enabled` with defaults), so no schema change or migration was needed.
- **P11 · Extra config:** `advanced.database.generateId: () => uuidv7()` (identity ids are uuid columns; SDD §9.1); `baseURL: env.BETTER_AUTH_URL`; `secret` from env (required in production by env.ts; Better Auth's dev default otherwise); a zod `validator` on `locale` (`en|hi|mr`) so bad input is a 400, not a DB CHECK error.
- **P11 · Password reset delivery:** `sendResetPassword` logs the URL and creates a user-targeted `PASSWORD_RESET` notification in **each org the user is an active member of** (`notification.org_id` is NOT NULL); a user with no org gets the log line only. The reset URL sits in the notification payload, visible only to that user. The web `/forgot` page (neutral message) is built with the auth screens (P5x/P6x), since no web auth UI exists yet.
- **P11 · Origin check placement:** the CSRF middleware runs right after helmet, **before** the Better Auth handler, so auth endpoints are covered too (Better Auth's own `trustedOrigins` check stays on as a second layer). Safe methods (GET/HEAD/OPTIONS) pass. The sign-in limiter (5/min/IP, `E_RATE_LIMITED`) is mounted on `/api/auth/sign-in` before the handler.
- **P12 · Scope:** `org.create`, `invite.accept` and the `me` query (P13) run before the user has an org, but P12 requires `X-Org-Id`. Definitions take an optional `scope: 'ORG' | 'USER'` (default ORG). USER-scoped handlers get a `UserCtx` (`orgId: null`, no roles), and only `roles: 'ANY_MEMBER'` makes sense there; ORG-scoped handlers keep the prompt's `Ctx` with `orgId: string`. The types keep the two apart.
- **P12 · Idempotency under concurrency:** a lookup before the transaction replays stored responses; the response is stored inside the command's transaction under the `(user_id, key)` PK, so a racing duplicate hits a unique violation, rolls back, and replays the winner's response (tested with two concurrent requests). The request hash is `sha256(canonical JSON of { command, parsed input })`; the stored and returned body is the JSON-safe `{ ok, data, receipt }` (BigInt → string).
- **P12 · Runner extras:** output is validated with `def.output` (DTO shape); a non-READ command whose `audit()` returns no entity fails with `E_INTERNAL` and rolls back (R7); the receipt carries `auditIds` as strings (bigserial). `confirmation.verify` fails closed: without a token `E_CONFIRMATION_REQUIRED`, with any token `E_CONFIRMATION_INVALID` until P75.
- **P12 · Code counter:** `nextCode` uses `INSERT … ON CONFLICT (prefix, year) DO UPDATE SET value = value + 1 RETURNING value` (a tagged-template `$queryRaw`). The upsert takes the same row lock as `SELECT … FOR UPDATE` and also covers the first code of a year. Prefix must be 2–5 uppercase letters.
- **P12 · Policies:** `assertHolder` and `assertUsable` (R6) are implemented now (trivial and fully specified); `canSeeLot` stays a stub that throws until P13.
- **P12 · Manifest:** `packages/shared/src/commands/manifest.ts` is generated (`pnpm --filter @herbproof/api manifest`), Prettier-ignored, and checked by `manifest.test.ts` (fails if stale). It also lists queries (tier `READ`) and each entry's `scope`. It's empty until P13 registers modules via `src/modules/index.ts`.
- **P12 · Acceptance nuance:** a bare `curl -X POST /api/cmd/test.echo` gets **403** from the P11 CSRF check (no `Origin`) before the session check; with `Origin: http://localhost:3000` it gets **401 `E_UNAUTHENTICATED`**. Both refuse; CSRF just runs first.
- **P12 · Lint config:** `@typescript-eslint/no-unused-vars` ignores `_`-prefixed names (stub parameters, required signatures).
- **P13 · Roles implied by org kinds:** the creator gets `ORG_ADMIN` plus COLLECTOR→`COLLECTOR`, PROCESSOR→`PROCESSOR`, LAB→`LAB_TECH`+`LAB_SIGNATORY`, MANUFACTURER→`QA_MANAGER` (the prompt didn't define the mapping). R4 still stops one person signing their own submission.
- **P13 · New error codes:** `E_ALREADY_EXISTS` (409), `E_LAST_ADMIN` (409), `E_INVITE_EXPIRED` (422; 410 isn't in SDD §12.2's list), `E_INVITE_USED` (409), `E_INVITE_EMAIL_MISMATCH` (403). Mirrored in new `packages/shared/src/errors.ts`; `test/errors.test.ts` checks parity.
- **P13 · Admin lockout guard:** `member.updateRoles`/`member.suspend` refuse to remove the last ACTIVE `ORG_ADMIN` (`E_LAST_ADMIN`).
- **P13 · Invites:** emails are compared lower-cased; accepting into an org where you already have a membership merges roles and reactivates it; single use is enforced with a conditional `UPDATE … WHERE accepted_at IS NULL` (safe under concurrency). The raw token appears only in the returned URL (and therefore in that request's idempotency response, which expires with the invite after 7 days): never in `invite` (sha256 only) or the audit trail.
- **P13 · Partner requests use the other org's slug** (the shareable handle). Re-requesting after a revoke reuses the same `partner_link` row (unique pair) and resets it to PENDING. Responding to your own request is 403.
- **P13 · Sandbox rule:** a user counts as a sandbox user if any membership is in a sandbox org. `orgContext` refuses mixing (403), `org.create` refuses sandbox users, `invite.accept` and `partner.request` refuse sandbox ↔ real.
- **P13 · `canSeeLot(db, ctx, lotId)`:** takes the DB handle (tx or client) and a lot id; rule as in the prompt, quoting SDD §4.4.
- **P13 · Shared schemas:** org inputs/DTOs live in `packages/shared/src/schemas/org.ts` (SDD §8) for reuse by web forms; `@herbproof/shared` now depends on `zod@4.6.7`.
- **P13 · Audit `orgId` override:** USER-scoped commands that act on an org (`org.create`, `invite.accept`) set the audit row's `org_id` to that org via `AuditEntry.orgId`.
- **P13 · Registry names:** single-segment names are allowed (the prompt's `me` query).
- **P13 · Test helper lesson:** `signUpAndIn` signs in through a fresh app per user, because the real 5/min/IP sign-in limiter trips after five users in one file, and it now fails loudly on a non-200 or missing cookie. (A first fix silently didn't apply because an exact-match edit missed a Prettier-reformatted file; edits are now verified.)
- **P14 · Model (superseded the same day, see below):** first chose `gemini-3.5-flash` (~4 s); `gemini-2.5-flash` is closed to new users and `gemini-3.8-flash` took ~46 s.
- **P14 · Web package:** only `@copilotkit/react-core` is installed (`CopilotKit` + `CopilotSidebar` from `@copilotkit/react-core/v2`); `@copilotkit/react-ui` is the deprecated v1 UI, so it isn't installed.
- **P14 · Spike page:** `/app` is a temporary spike page with a bare sign-up/sign-in form and hard-coded copy (no auth UI exists yet); the real app shell replaces it (P5x/P6x).
- **P14 · SSE through the rewrite:** buffered under `next start` (gzip of proxied responses). Fixed with `Cache-Control: no-cache, no-transform` + `X-Accel-Buffering: no` on the stream; verified locally and on Vercel. No CORS fallback (ADR-0007 unchanged).
- **P14 · CopilotKit telemetry:** on by default; disabled with `COPILOTKIT_TELEMETRY_DISABLED=true` (code default + env). `@scarf/scarf` install-time analytics is denied in `allowBuilds`.
- **P14 · Security pins (`pnpm-workspace.yaml` overrides):** `undici` 6.29.2, `@fastify/busboy` 3.2.7, `graphql-scalars` 2.0.1, and zod 4.6.7 for `@copilotkit/runtime`/`@copilotkit/shared` fix 7 high advisories. **Owner decision:** ignore only `GHSA-mrhx-c7xc-m3w5` (zod 3 deep inside CopilotKit; zod 4 everywhere breaks `@copilotkit/react-core`), mitigated by a 256 KB body cap on `/api/copilotkit`. Remove when CopilotKit ships on zod 4.
- **P14 · `DIRECT_URL`:** optional env var; `prisma.config.ts` prefers it so migrations bypass Neon's pooler. Locally unset (both URLs are direct).
- **P14 · Render build:** `NODE_ENV=development pnpm install --frozen-lockfile` (instead of `--prod=false`), plus `pnpm --filter @herbproof/shared build` before the API build (the API imports `@herbproof/shared`, which the blueprint missed). Service created through the Render connector (not the blueprint), so the blueprint's `generateValue` secrets were generated in the dashboard by the owner. `infra/render.yaml` matches the live settings.
- **P14 · Secrets handling:** I never read `.env` (protected) or put secrets in tool calls. The owner pasted `DATABASE_URL`, `DIRECT_URL`, `GOOGLE_API_KEY` and generated `BETTER_AUTH_SECRET`/`COPILOT_CONFIRM_SECRET` in the Render dashboard.
- **P14 · Gemini model and limits (updated 5 Dec, owner):** the AI Studio rate-limit page lists only `gemini-3.5-flash-lite` on the free tier (RPD 500), so `LLM_MODEL` defaults to it and `COPILOT_GLOBAL_DAILY_CAP` defaults to 400 (80%); both set on Render by the owner. Thinking level `low` (never `minimal`) in the model config. Probe latency with thinking `low`: plain 1.6–1.9 s, tool call 3.1 s; deployed Copilot turn (tool call + streamed answer) 3.7 s. The earlier `gemini-3.5-flash` notes are superseded.
- **P20 · Search:** `material.search` matches botanical, common and regional (Hindi/Marathi) names with `ILIKE` and ranks by `pg_trgm` similarity (also catches typos like "Withnia"). Migration `catalog_search` creates the extension and a GIN trigram index; the index is also declared in `schema.prisma` (`ops: raw("gin_trgm_ops")`, `type: Gin`), otherwise Prisma treats it as drift and its next `migrate dev` would drop it (that drift caused an interactive prompt that hung once).
- **P20 · Limits are exact decimals:** spec limits are lab values (`numeric(24,8)`), not quantities. They travel as normalized decimal strings ("2.00" = "2"); `min < max` uses an integer-scaled comparison in `packages/shared/src/decimal.ts` (no floats).
- **P20 · Drafts:** one DRAFT per spec at a time (`E_ALREADY_EXISTS`); `updateDraft` requires `expectedRowVersion` (optimistic concurrency, SDD §9.1) → `E_CONFLICT_VERSION` on a stale save; only DRAFT versions are editable.
- **P20 · Approve:** every state change is a conditional update on the state that was read, so two approvals of the same draft can't both succeed; two different drafts racing hit the partial unique index → `E_CONFLICT_VERSION`. `effective_from` defaults to today. Approve/retire audit both affected versions.
- **P20 · Materials are global** (SDD §9.2): any org's ORG_ADMIN/QA can add one; `created_by_org` records who. Sandbox orgs share the same global catalog (noted for P48).
- **P20 · Tests:** the race test forces a real overlap (an open transaction holds one approval while the API approves the other); a plain `Promise.all` race was timing-dependent. Catalog tests use a fresh app per test because the real 60 commands/min/user limiter trips across the file.
- **P21 · Public site view:** `toPublicSite()` / `PublicSiteDTO` (`.strict()`) in `packages/shared/src/schemas/sites.ts` is the only site shape for public or cross-org output: type, state, and district only when `public_precision = DISTRICT`; a stray `lat`/`lng` key fails parsing. P47 (passport) and lineage summaries must use it.
- **P21 · Coordinates:** exact decimal strings with ≤ 6 decimals (`numeric(9,6)`), lat ±90 / lng ±180, given in pairs; `site.update` must change both together. State is validated against the 28 states + 8 UTs list.
- **P21 · Labels:** "Cultivated"/"Wild-collected" (plus Hindi/Marathi) live in `apps/web/src/messages/*.json` under `siteType`, not in the API.
- **P22 · Lot table additions** (migration `lot_declaration`): `code` is nullable until submit (unique allows many NULLs) with a CHECK that only a DRAFT may lack it; new `package_count` (CHECK ≥ 0), `package_type`, `collector_names text[]`, `notes`, `updated_at` (for the `(updated_at, id)` cursor) and an index `(holder_org_id, updated_at desc, id desc)`. "Cultivation" is read from the site's type, not stored twice.
- **P22 · Submit confirms what was seen:** `lot.submit` takes `expectedRowVersion` + the critical values (`qtyKg`, `materialId`, `siteId`, `harvestDate`); any difference from the stored draft → `E_CONFLICT_VERSION`. This also gives `criticalFields` real inputs for the Copilot read-back. The CREATE operation gets its own code (`OP-YYYY-NNNNNN`).
- **P22 · Drafts:** `site_id`/`harvest_date` optional while DRAFT, required at submit; editing a non-DRAFT lot → `E_LOT_NOT_USABLE` ("A submitted lot changes through operations or amendments"). Harvest date ≤ today in Asia/Kolkata (`packages/shared/src/dates.ts`).
- **P22 · Amend:** only the origin (declaring) org; not on drafts; one `lot_amendment` row and one audit event per changed field, plus the LOT event; needs a reason. Unknown/quantity keys are caught with the exact message "Quantity changes only through operations".
- **P22 · Visibility:** `lot.list` shows lots the org holds; `lot.get`/`lot.history` follow `canSeeLot` (drafts: origin org only). Other orgs see the site only at public precision and no collector names/notes. In `lot.history`, other orgs' events appear without `before`/`after` (R12).
- **P22 · Transaction limits:** `withTx` now waits up to 10 s for a connection and allows 15 s per transaction (Prisma defaults 2 s / 5 s failed a 10-way concurrent code test under the full Turborepo load; Render's free CPU is slower still).
- **P23 · Routes:** `POST /api/evidence` (multipart) and `GET /api/evidence/:id/download` are a prompt-mandated exception to "generated routes only" (binary in/out). The upload route only parses; all rules (sniffing, 5 MB, link permission, sandbox cap) live in the registry commands `evidence.upload` / `evidence.supersede`, which run through the normal runner (validation, idempotency, one transaction with the blob, audit). Neither is a Copilot tool (uploads are human, SDD §15.12). Same 60/min/user limit as commands.
- **P23 · Bytes in hashes and audits:** `toJsonSafe` turns any `Uint8Array` into `{ $bytes: sha256, size }`, so idempotency hashes and audit rows never contain file contents.
- **P23 · Schema:** `evidence_blob.mime` added (the prompt's `StoragePort.get` returns `{ bytes, mime }`); CHECKs: allowed MIME types on both tables, `evidence.size_bytes` in 1..5 MB.
- **P23 · Limits:** Content-Length over 5 MB + 64 KB is refused before reading; busboy's per-file limit is set one byte above 5 MB (it signals on reaching the limit), so exactly 5 MB passes and 5 MB + 1 is rejected without ever buffering more. Messages: "Files are limited to 5 MB.", "Only PDF, PNG, JPEG or WebP files are accepted."
- **P23 · Access:** attaching needs access to the linked record (lot via `canSeeLot`, own drafts, own site/review, transfer/test-order parties); download is allowed for the uploading org or an org that can access the linked record, else **403** (the prompt's case). Download headers: `attachment` (ASCII fallback + RFC 5987 UTF-8 name), `nosniff`, `private, no-store`; `?org=` works for plain links.
- **P23 · Supersede:** a new row with `supersedes_id`, same link, old file kept; a file already replaced can't be replaced again (`E_CONFLICT_VERSION`).
- **P23 · S3:** `s3Storage` is a stub that fails loudly (`STORAGE_DRIVER=s3` not implemented), per D4.
- **Storage budget (owner request, 5 Dec):** `storage_counter` (scopes `GLOBAL`, `SANDBOX`, `ORG:<uuid>`; CHECK ≥ 0; seeded from existing files by the migration). The upload transaction reserves space with a row-locked upsert, GLOBAL first then the org's pool, before writing the blob; over a limit → `E_STORAGE_FULL` (global 400 MB) or `E_ORG_QUOTA` (50 MB per org, or the shared 100 MB sandbox pool), both HTTP 422, and the whole transaction (increments included) rolls back. `releaseStorage` exists for the sandbox reset (P48) and future deletions; nothing deletes evidence yet (supersede keeps the old file, so replaced files still count). Messages: API English with the limit; web `errors.E_STORAGE_FULL` / `errors.E_ORG_QUOTA` in en/hi/mr. Query `storage.usage` (any member) for the settings screen.
- **Strict public lot view (owner request, 5 Dec):** `PublicLotDTO` / `toPublicLot()` in `packages/shared/src/schemas/lots.ts`, same pattern as `toPublicSite`: `view: 'SHARED'`, `.strict()` at every level (lot, material, orgs, public site). Collector names, notes, `declared_by`, site name/id and coordinates can never appear; a stray field fails parsing. The own view carries `view: 'OWN'` and is only for the declaring (origin) org; `lot.list` / `lot.get` return the discriminated union `LotView`. **P47 (public passport) and any lineage/recall summary for other orgs must build only on `PublicLotDTO` (via `toPublicLot`), never on the own `LotDTO` or a Prisma row.**
- **P30 · Pure ledger + thin persistence:** the quantity rules for every step (merge, split, process, sample, dispatch, receive, dispose) are pure functions in `modules/operations/ledger.ts`; the commands run them on row-locked lots and persist the result (`service.ts`). The property test drives the ledger (1,000 runs CI / 10,000 with `PROP_RUNS`, ~5 s), and a second **DB-backed** property test drives the real commands (`PROP_DB_RUNS`, default 15) with the invariant checked in SQL. Sample/dispatch/receive/dispose exist only as ledger functions until P31/P40/P45, which must reuse them.
- **P30 · Isolation:** operations run at **ReadCommitted** with `FOR UPDATE` on every lot they write (TypedSQL `lockLotsForUpdate`, sorted ids) and the row-locked code counter. Serializable (planned in P12) would turn lock waits into 40001 aborts + retries under contention; with explicit locks, a waiting transaction re-reads the committed quantity, which is exactly R1.
- **P30 · TypedSQL in CI/builds:** `generate` is now `prisma generate --sql`, which reads the migrated schema; CI applies migrations **before** lint/typecheck (Render already migrates before generating). The `@param` annotation can't express `uuid[]`, so the type is inferred from `$1::uuid[]`.
- **P30 · Rules as implemented:** merge needs ≥ 2 whole lots of one material + form; split keeps the remainder (DEPLETED at 0); process needs one material across inputs, output form chosen, losses only MOISTURE/FOREIGN_MATTER/DUST/SPILLAGE/OTHER (transit losses belong to receive), edges allocate the output by input share with the largest-remainder method (`allocateProportionally`, shared). A lot the org neither holds nor originated → `E_NOT_FOUND` (no existence leak); originated but no longer held → `E_NOT_HOLDER`. Output lots are DERIVED, ACTIVE, coded `LOT-…`, operation coded `OP-…`.
- **P30 · `checkBalance` in shared:** exact, no tolerance, also rejects negative amounts; the web MassBalanceBar must import it from `@herbproof/shared`.
- **P30 · Lock-hold timing (owner request):** `core/metrics/lockTiming.ts` records lock-acquired → commit/rollback per transaction; the runner logs it at debug (`lockHeldMs`); the contention test writes `apps/api/test-results/lock-timing.json` (git-ignored). 20 mixed concurrent operations on 6 overlapping lots, local Docker Postgres, 8 isolated runs: **p50 2.2–4.5 ms, p95 51–108 ms, max 64–120 ms**; inside the full parallel suite (n = 38, all concurrency tests): p50 3 ms, p95 31 ms. Most likely cause of the tail: every operation also takes the single `code_counter` row (`OP`, `LOT` codes) while it holds its lot locks, so all 20 queue behind each other even when their lots don't overlap (20 × ~5 ms ≈ the observed max). Not yet proven by a profile; revisit if production p95 matters (e.g. allocate codes before locking lots, or per-prefix sequences).
- **P31 · Transfer rules as implemented:** dispatch locks the lot, requires holder + ACTIVE/non-recalled (R6) + an ACTIVE partner link (PENDING/REVOKED/none → `E_PARTNER_REQUIRED`); the holder stays the sender until receipt (the lot is IN_TRANSIT, so nobody can use it). Cancel/receive change the transfer only `WHERE status = 'DISPATCHED'` after locking the lot row: a second receive, a receive after cancel and a cancel after receive are all `E_CONFLICT_VERSION` (409), including when they race. The sender trying to receive or the receiver trying to cancel → `E_FORBIDDEN`; a third org → `E_NOT_FOUND`. Receive does not re-check the partner link, so goods already in transit are never stranded by a revoke.
- **P31 · Receive:** a RECEIVE operation in the receiver's org with the lot as input (dispatched) and output (received), plus TRANSIT_DAMAGE / TRANSIT_SHORTAGE losses, so the conservation invariant holds across orgs. Received 0 → the lot is DEPLETED. Receipt notes are appended to the dispatch note. "Optional evidence" = `evidenceIds` already uploaded to the transfer (evidence `linkedType TRANSFER`, P23 route); each must belong to this transfer and the receiver's org; recorded in the operation's params.
- **P31 · Notifications:** `core/notify/notify.ts` writes `notification` rows in the command's transaction. Besides "notify the sender" on receipt (`TRANSFER_RECEIVED[_WITH_DISCREPANCY]`), the receiver is told about dispatch (`TRANSFER_INCOMING`) and cancel (`TRANSFER_CANCELLED`); the inbox UI comes later.
- **P31 · Transfer DTO:** both parties see the same record with `direction` from the viewer's side; lot info is code, material and form only (no collector names, notes or coordinates). `transfer.list` pages by uuidv7 id (time-ordered).
- **P32 · R15 fix found by the matrix:** evidence attach used the read rule (`canSeeLot`), so an org with an investigation flag (or a former sender) could add evidence to another org's lot. Attaching to a LOT or SAMPLE now requires the org that **holds** the lot; reading/downloading keeps the §4.4 visibility rule.
- **P32 · Matrix design:** C runs every registry entry with **all six roles**, so a refusal must come from the record rules, not the role check. Each entry is `deny` (aimed at A's record → must be `E_NOT_FOUND`/`E_FORBIDDEN`) or `own` (works only inside the caller's org, its own user or the global catalog; it may succeed, with a written reason). After every call, A's state snapshot (lots, specs, versions, sites, members, transfers, evidence, amendments, operations, org) must be byte-identical and `expectNoLeak` scans the body or error for A's ids, codes, site name/coordinates, collector names and notes (values the caller itself sent are ignored).
- **P32 · By design, not a leak:** `partner.request` (by slug) and `partner.list` show the requested org's public identity (id, slug, name); the matrix allows exactly those values for those two entries. Materials are a global catalog (SDD §9.2).
- **P32 · R15 check:** the investigator org runs every `deny` entry against A's records: only `lot.get`/`lot.history` on the flagged lot succeed (shared view, no personal data); everything else is refused and A's state is unchanged. Partner B sees only the transferred lot (shared view) and its transfer; not A's other lots, drafts, specs, sites or evidence attach.
- **ADR-0011 · Code allocation before lot locks (owner request, closes chapter 04 open item 1):** the runner reserves each command's declared codes (`codes: (input) => ({ OP: 1, LOT: n })`) in a short autocommitted upsert **before** opening the transaction; handlers take them with `codes.take(prefix)`. Not sequences: a yearly `CREATE SEQUENCE` needs DDL that the P95 least-privilege role won't have. Not inside the handler: a second pool connection per transaction can starve the 5-connection pool. Gaps are accepted (SDD §9.2, v1.4.2). Before/after runs interleaved on the same machine: lock-hold **p50 3.2–4.1 → 3.8–4.8 ms, p95 86–99 → 65–73 ms**. The chapter 04 claim that the counter "dominated" the tail was **wrong**: it was about a quarter of it. `pg_stat_activity` sampling shows the rest is lock holders waiting for Node to send their next statement (`idle in transaction / ClientRead`), not database waits.
- **P40 · Sample = SAMPLE operation through the ledger (closes chapter 04 open item 7 for sampling):** `sample.create` locks the lot and runs `planSample` (R1, R6, held-by) and `applyPlan`, so the grams leave the lot as a SAMPLE operation (input = sampled grams, no output, no loss) and count as `samples` in the balance (`OperationResultDTO.balance` now also has `sampleG`). A fully sampled lot becomes DEPLETED.
- **P40 · Ownership:** a sample belongs to the org of its SAMPLE operation (the lot can move after sampling); `sample` has no org column. Only that org can send it, request orders on it or list it.
- **P40 · Request rules:** spec version must be the requester's own and APPROVED (else `E_SPEC_NOT_APPROVED`), and its spec must match the sampled lot's **material and form** (else `E_VALIDATION`). The lab must be a LAB org; another org's lab needs an ACTIVE partner link (`E_PARTNER_REQUIRED`); an org with kind LAB may address itself (in-house lab, no link). REJECTED/CONSUMED samples can't be ordered.
- **P40 · Retest:** only from a SIGNED parent, by the requester; the child keeps the parent's sample, lab and **pinned spec version** (so the two results compare, even if a newer version was approved since); the partner link is re-checked.
- **P40 · Sample status:** `sample.send` (CREATED → SENT) needs one of the sample's own REQUESTED/ACCEPTED orders; accept → sample RECEIVED; reject (reason ≥ 10) → sample REJECTED (the lab refused the physical sample). Decisions change the order only `WHERE status = 'REQUESTED'`: a second decision is `E_CONFLICT_VERSION`.
- **P40 · Lab visibility (SDD §4.4):** the order DTO gives the lab the sample, a strict `SampledLotDTO` (id, code, material, plant part, form) and `PinnedSpecDTO` (no approver or org internals); `lot.get` stays not-found for the lab. Requester → `E_FORBIDDEN` on lab actions, a stranger → `E_NOT_FOUND`. Tabs: new, in_progress, returned (latest result set RETURNED), submitted, signed, closed. Notifications: requested/retest → lab; accepted/rejected → requester.
- **P40 · Test helpers:** `test/helpers/world.ts` (orgs, partner links, approved spec versions, lots, `ctxOf`, `codeOf`) for command-level lab/QA tests; the isolation matrix gained a LAB partner, an approved spec, a sample and a test order (53 entries).
- **P41 · Who does what:** LAB_TECH saves drafts and submits; LAB_SIGNATORY returns, signs (RESERVED) and starts amendments; only the order's lab org (requester → `E_FORBIDDEN`, stranger → `E_NOT_FOUND`). Every transition is a conditional update on status (and `row_version` where the editor carries one): stale saves, double signs and racing signatories → `E_CONFLICT_VERSION`.
- **P41 · Drafts:** `saveDraft` replaces the whole result list of the open version (like spec drafts); `expectedRowVersion` is required once the set exists; results must be for parameters of the **pinned** version; `not_tested` needs a remark and no value, otherwise a numeric or text value is required. Values/LOD/LOQ are exact decimal strings (no floats). The first save moves the order ACCEPTED → IN_PROGRESS; saving a RETURNED set makes it DRAFT again (same version).
- **P41 · Submit:** needs ≥ 1 result and a CoA evidence id uploaded **by the lab** to this test order (or this result set); completeness of REQUIRED parameters is left to the evaluator (P42: INCOMPLETE). Lab signatories get a role-targeted notification.
- **P41 · Sign (SDD §13.4):** R4 compares with the stored `submitted_by`, so it holds even for a user with both roles. An amendment's signature flips the previous version to SUPERSEDED (the only change the R3 trigger allows) in the same transaction; the order stays SIGNED throughout an amendment (SDD §10), so submit/return of an amendment don't touch the order. The requester is notified (`RESULT_SET_SIGNED` / `RESULT_SET_AMENDED`).
- **P41 · Visibility:** new query `resultSet.get(testOrderId, version?)`: the lab sees every version incl. drafts; the requesting org sees only SIGNED/SUPERSEDED versions (default: the current SIGNED one) and no lab internals (`lab: null`: entered/submitted by, return reason). The signatory's name is shown, as on a CoA.
- **P42 · Evaluator order (SDD §12.6):** missing/not-tested → unit/method mismatch (case- and space-insensitive, no conversions) → REPORT_ONLY → "< LOQ" → MAX/MIN/RANGE (inclusive limits, exact decimals). "< LOQ" is `value_text` matching `< LOQ` (any case/spacing) with `loq` set.
- **P42 · Where §12.6 is silent (never pass on uncertainty):** "< LOQ" against MIN/RANGE → NON_CONFORMING when LOQ ≤ min (the value is certainly below the minimum), else INCONCLUSIVE; "< LOQ" without an LOQ → INCONCLUSIVE; a text value against a numeric limit → INCONCLUSIVE; a spec parameter without its limit → INCONCLUSIVE. Rule strings: `MAX ≤ 10 · v2` etc. with limits in canonical form (`10`, not `10.0`); the "< LOQ" rule reads `LOQ 0.2 ≤ max · v2` / `LOQ 0.5 > max · v2` / `LOQ 0.5 ≤ min · v2`. Each row also carries a human `note`.
- **P42 · `resultSet.evaluate` input:** `{ resultSetId }` (that set; the requester only SIGNED/SUPERSEDED), `{ testOrderId }` (latest SIGNED, both parties), `{ testOrderId, draft }` (lab only: unsaved results, for live preview while typing). Always the order's pinned version (R9). Output adds `source`, `resultSetId/Version`, `specVersion`.
- **P42 · Decimal strings:** Prisma's `Decimal#toString()` prints `1e-8` for small values, which `DECIMAL_RE`/`compareDecimal` reject; `decimalToString` (`toFixed()` + normalize) is now used for spec limits and results.
- **P45 · Review basis (R9):** `qa.openReview` takes a spec version that must be APPROVED **and** pinned on a test order of one of this lot's samples with a SIGNED result set; the dossier evaluates that latest signed set on its own pinned version. (Evaluating supplier results against a different spec would need parameter matching across versions; out of scope.) The quantity is given in kg (`qtyUnderReviewKg`, like every other input; stored as grams); default = the whole lot. One OPEN review per lot (lot row locked). `transfer_id` = the latest transfer that brought the lot to this org.
- **P45 · Upstream lineage early:** R13's "or its source" needs real ancestors, so `prisma/sql/lineageUpstream.sql` (recursive CTE, depth ≤ 50, distinct edges) and exact contribution shares (`modules/lineage/shares.ts`, bigint fractions, percent rounded half up to 1 decimal) were written in P45 and used for the dossier's origins instead of the direct-parents stub. P46 builds on them.
- **P45 · R13 as implemented:** creators = `declared_by` of the lot and every ancestor + the actors of their `lot.submit` audit events (the lot row doesn't store the submitter). Derived lots are declared by the operation's performer, so a processor can't approve their own output. **Exception:** children of a DISPOSE (QA decision) don't count, so the QA manager who quarantined a lot may release it; the production ancestors still count. R13 also guards `qa.releaseQuarantine` / `qa.rejectQuarantine`.
- **P45 · Decide:** RESERVED; locks the lot, R13, review OPEN at `expectedRowVersion`, lot usable, optional `dossierHash` read-back (a changed dossier → `E_CONFLICT_VERSION`), R5 via the ledger's `planDispose` (closes chapter 04 open item 7), DISPOSE operation through `applyPlan` (new `outputStatuses`), allocation rows, review DECIDED with `evaluation_snapshot` and `dossier_snapshot_hash`; sender notified (`QA_DECIDED`) when the lot arrived by transfer. Each allocation kind at most once. Real child lots get `LOT-…` codes (the `-A/-Q/-R` scheme is for the sandbox seed, P48).
- **P45 · Dossier hash** = sha256 of canonical JSON of the reviewed content (review id/code/qty/version, lot view, quantities, transfers, sample, order, signed set, evaluation, origins, evidence) — not the decision fields. Stable across reads; changes when e.g. evidence is added.
- **P45 · Quarantine commands** return the view-aware `LotView`, so a received lot never exposes the origin org's collector names or notes. ADR-0009 (child lots) filled in and Accepted.
- **P45 · New query `qa.list`** (SDD §12.4 lists it) for the review list / My Work.
- **P46 · Performance (prompt item 7):** 2,000 lots in a deterministic **layered** random DAG (8 layers × 250, 1–3 parents from the layer below, ~3,400 edges; the largest impact set is 1,779 lots), 60 random lots, local Postgres 16, 3 runs: **`lineage.trace` p50 15–16 ms, p95 68–71 ms; `lineage.recallImpact` (uncached) p50 28 ms, p95 39–40 ms** (target < 200 ms). The first generator (parents among the previous 40 lots) built ~1,900-level chains, unlike any supply chain, and was replaced. The test asserts < 200 ms locally, < 1,000 ms on CI runners, and writes `test-results/lineage-perf.json`.
- **P46 · JIT off (migration `disable_jit`):** recall impact first measured p95 439 ms; `EXPLAIN ANALYZE` showed **372 ms of JIT compilation for a 15 ms query** (the recursive CTE's estimate, 230k rows vs ~950 actual, crosses `jit_above_cost`). `ALTER ROLE CURRENT_USER SET jit = off` (own-role setting, no superuser needed, works on Neon; new connections). **P95:** the least-privilege app role must get `jit = off` too.
- **P46 · Recall impact query** recurses on lot ids only (no depth column): `UNION` visits each lot once and ends even on a corrupt cyclic graph, and a recall covers the **whole** lineage (no depth cap). `lineageUpstream`/`lineageDownstream` keep depth ≤ 50 (SDD §12.5) for traces.
- **P46 · Shares** moved from exact rationals to **18-decimal integer fixed point** (bigint, still no floats): exact fractions' denominators grew to thousands of digits on the large DAG. Error < 1e-15 %, far below the 0.1 % shown. Shares are computed over the full closure and the display is cut to `depth` (default 3, max 10), so a node reachable by a longer path still gets its full share; `truncated` says more exists.
- **P46 · Visibility in traces (SDD §4.4):** any lot the viewer may see can be traced (holder/origin, transfer party with an active link, investigator); nodes of lots the viewer doesn't hold show identity, holder name, alert and share only (`status`/`qtyKg` null), edge grams only next to an own lot. Recall impact rows likewise.
- **P46 · Cache:** 60 s per root lot; invalidated **after commit** through a new per-transaction `afterCommit` hook in the runner (rolled-back commands never invalidate; nothing re-caches state that is about to change) by `applyPlan` (all operations, samples, dispositions), transfers, quarantine release/reject, flags and recall.
- **P46 · Investigations:** the raiser's org must have held, originated or moved a lot in the impact set (else not-found). Flags are skipped for recalled lots and for lots the **same org** already flagged OPEN (another org's flag doesn't stop this org's own investigation, so it gets its own read access). Every holder and origin org gets a system notification linking `/app/trace/<root code>`. Nothing left to flag → `E_VALIDATION` (an audit needs an entity). `investigation.clear` takes a `flagId` (raiser or the lot's holder) or a `rootLotId` (the raiser closes all its flags); reason required (audited).
- **P46 · Recall:** RESERVED, holder's QA; terminal (`E_CONFLICT_VERSION` the second time); orgs with an OPEN flag on the lot are notified (`LOT_RECALLED`); output is the view-aware `LotView`.
- **P47 · Passport on the strict public lot view (owner rule):** `buildPassport` takes every lot field from `toPublicLotView()` (= `toPublicLot`, the strict `PublicLotDTO`), for the lot and for each source lot. Origin, process and tests are derived summaries without quantities, people or raw values. `PassportDTO` is `.strict()` at every level, and a test snapshots the exact key set (SDD §12.7 whitelist) and checks that no private value (collector names, notes, site name/coordinates, quantities, raw results, user/lot ids) appears.
- **P47 · Passport content as implemented:** status + alert + `alertSince` (oldest OPEN flag or the recall); origin = public site places of the SOURCE lots, wild/cultivated share **by mass** through the lineage shares, source-lot count, harvest years; process = COLLECTED, MERGED, PROCESSED (steps), SPLIT, DISPOSED, RECEIVED in time order, with org names; tests = per group (HEAVY_METALS, PHYSICAL, MICROBIAL, MARKERS, + OTHER if used) CONFORMING / NON_CONFORMING / MISSING / NOT_TESTED with a LAB_SIGNED evidence badge. Tests come from the lot's own samples and, up through single-parent SPLIT/DISPOSE edges, from the lot it is a portion of (a merge or process makes new material, so tests stop there); a signed retest supersedes its parent order. Group mapping in `packages/shared/src/paramGroups.ts`. Disclaimer verbatim from the canvas (`PASSPORT_DISCLAIMER`); the web will show its translation.
- **P47 · Schema change:** `passport.org_id` (the issuing org, migration `passport_issuer`): the passport table only had the publishing user, and the lot's holder changes after a transfer. Publish: QA of the holder; one live passport per lot (`E_ALREADY_EXISTS`); a revoked one can be republished with a **new** slug. Revoke: the issuing org or the current holder. Slugs: 10 chars of Crockford base32 from crypto-random bytes, looked up case-insensitively with i/l → 1, o → 0.
- **P47 · Public routes:** `GET /api/public/passport/:slug` (`Cache-Control: public, max-age=60, s-maxage=60`; revoked/unknown → 404) and `GET /api/public/live-lot` (latest audit event on a submitted lot of a **sandbox** org via TypedSQL `latestSandboxLot.sql`; `statusLabel` is a key such as ACTIVE / UNDER_INVESTIGATION / RECALLED for the web to translate; 30 s in-process cache + the same CDN header).
- **P47 · Notifications:** visible = the active org's org-wide ones, those addressed to the user, and those targeted at a role the user holds; read state per user in `notification_read` (the row's own `read_at` is unused). `notification.list` returns unread first, then read, newest first, with a two-phase cursor; `markRead` (only visible ids; others ignored) and `markAllRead` are DRAFT-tier commands audited once on the reader.
- **P47 · My Work:** sections exactly per screen 06 (keys `draft_lots`, `incoming_transfers`, … `specs_in_draft`), union for multi-role users ordered by the table order of their first role; each `{ key, count, items ≤ 5 }`, items carry data only (names, codes, kg) and an `href`. "Awaiting my signature" never lists sets the user submitted (R4). `investigationBanner` when any held lot has an OPEN flag.

## Design drift

---

## 2026-12-04 · Day 1
Prompts done: P00
Tests: n/a (no code yet)
Changes: `.claude/commands/*`, `.claude/settings.json`, `.mcp.json` installed from `setup/`; ADR stubs 0001–0010 (Proposed); repo-local git identity; Environment + My understanding sections.
Deviations: see Deviations (date, Node/pnpm location, existing repo, attribution setting).
Design drift: none
Blockers: none. Node 24 comes from the `herbproof` launcher (system Node 22 kept for another project).
Next: P01

### P01 · Monorepo scaffold
Changes: root `package.json` (engines node >=24, turbo scripts, lint-staged, simple-git-hooks), `pnpm-workspace.yaml`, `turbo.json`; `packages/tsconfig` (base/node/next), `packages/eslint-config` (base: typescript-eslint strict-type-checked + import-x order; next: + Next plugin + react-hooks, P50 TODO marker), `packages/shared` (`kgToGrams`, `gramsToKgString`, `quintalToGrams` on decimal strings, no floats); Prettier, `.editorconfig`, `.gitattributes` (LF).
Versions (exact): turbo 2.11.13, typescript 6.0.3, prettier 3.10.2, vitest 5.1.2, lint-staged 17.6.3, simple-git-hooks 2.14.0, eslint 10.16.0, typescript-eslint 8.74.0, eslint-plugin-import-x 4.19.0, @next/eslint-plugin-next 16.5.0, eslint-plugin-react-hooks 7.1.1.
Tests: lint ✓ typecheck ✓ unit ✓ (shared: 35 tests) · prettier --check ✓
Deviations: TS 6.0.3 instead of 7; simple-git-hooks instead of lefthook (Device Guard); root ESLint config; see Deviations.
Design drift: none
Next: P02

### P02 · API skeleton (Express 5, ESM)
Changes: `apps/api` package (ESM): `src/config/env.ts` (zod, frozen `env`, key/problem table + exit 1), `src/core/logger.ts` (pino, redaction), `src/core/errors/{codes,AppError,errorHandler}.ts`, `src/app.ts` (trust proxy → pino-http uuidv7 `X-Request-Id` → helmet → P11 auth placeholder → json 1 MB → 300/min/IP limit → health → 404 → error handler), `src/routes/health.ts`, `src/main.ts` (SIGTERM/SIGINT graceful close, 10 s force), `test/health.test.ts`. Local `.env` created from `.env.example` (gitignored).
Versions (exact): express 5.3.0, helmet 8.3.0, pino 10.4.0, pino-http 11.0.0, zod 4.6.7, express-rate-limit 8.7.5, uuid 14.0.3, cors 2.8.6 (dev), tsx 4.23.15, @types/express 5.0.6, supertest 7.3.2, @types/supertest 7.2.1.
Tests: lint ✓ typecheck ✓ unit ✓ (shared 35, api 4) · build ✓ · acceptance: `pnpm --filter @herbproof/api dev` + `curl localhost:4000/api/health` → `{"ok":true,"uptime":…}` with uuidv7 `X-Request-Id`; bad env → table + exit 1.
Deviations: root `.env` loading, env strictness by NODE_ENV, error status map, cors unwired; see Deviations.
Design drift: none
Next: P03

### P03 · Database: Postgres, Prisma 7, driver adapter
Choice (step 2): **Docker** (Docker Desktop 29.2.1), not Neon: `infra/docker-compose.yml` with `db` (postgres:16-alpine, named volume, host 5434) and `db-test` (tmpfs, 5433), both with `pg_isready` healthchecks.
Changes: `apps/api/prisma.config.ts` (schema, migrations, seed `tsx prisma/seed/index.ts`, `env('DATABASE_URL')`, loads root `.env`); `prisma/schema.prisma` (`prisma-client` generator + `typedSql` preview, `CodeCounter` → `code_counter`, PK (prefix, year)); migration `20261204145224_init`; `src/db/prisma.ts` (PrismaPg `max: 5`); `src/db/tx.ts` (`withTx`, ReadCommitted default, 3 retries on 40001/40P01/P2034 with 50–200 ms jitter); `/api/ready` → `SELECT 1`, 503 on failure; test harness (`testDb.ts`, `globalSetup.ts`, `setup.ts`).
Versions (exact): prisma 7.10.1, @prisma/client 7.10.1, @prisma/adapter-pg 7.10.1, pg 8.23.1, @types/pg 8.23.1.
Tests: lint ✓ typecheck ✓ unit+integration ✓ (shared 35, api 16, incl. a real SERIALIZABLE conflict retried by `withTx`) · build ✓ · acceptance: compose up healthy, `migrate dev --name init` applied, `/api/ready` → 200 on dev DB (:5434), tests on :5433.
Deviations: dev DB on 5434; Prisma 7.10.1 pin; drop+deploy instead of `migrate reset` (owner decision); generate task; see Deviations.
Design drift: none
Next: P04

### P04 · Web skeleton (Next.js App Router)
Changes: `apps/web` from `create-next-app@16.5.0` (TS, App Router, `src/`, Tailwind v4, ESLint), package `@herbproof/web` (ESM); `next.config.ts` (rewrite `/api/:path*` → `${API_ORIGIN}/api/:path*`, `typedRoutes: true`, AVIF/WebP, next-intl plugin); next-intl `en`/`hi`/`mr` (default `en`, `as-needed`, `NEXT_LOCALE` cookie) in `src/lib/i18n/{config,request}.ts` + `src/proxy.ts`; messages with `app.name`; `src/app/providers.tsx` (TanStack Query: staleTime 30 s, retry 1, no focus refetch outside prod); temporary scaffold page with a client `/api/health` fetch; tsconfig/ESLint from the shared packages.
Versions (exact): next 16.5.0, react 19.3.1, react-dom 19.3.1, next-intl 4.16.3, @tanstack/react-query 5.108.4, tailwindcss 4.3.3, @tailwindcss/turbopack 4.3.3.
Tests: lint ✓ typecheck ✓ unit+integration ✓ (shared 35, api 16) · `pnpm --filter @herbproof/web build` ✓ (/en, /hi, /mr SSG) · acceptance: `pnpm dev` runs both apps; `localhost:3000/api/health` → API via rewrite (200 + `X-Request-Id`); browser at `localhost:3000` shows "HerbProof — scaffold" + `{"ok":true,…}`; `/hi` 200, `/en` → `/`, `Accept-Language: hi` → `/hi`.
Deviations: `[locale]` segment + `next/root-params`; API dev via `node --watch`; scaffold defaults off; see Deviations.
Design drift: none (no designed screen yet)
Next: P05

### P05 · CI and deploy descriptors
Changes: `.nvmrc` (24); `.github/workflows/ci.yml` (push + PR: checkout → pnpm → Node from `.nvmrc` → frozen install → lint → typecheck → Postgres 16 service → `prisma migrate deploy` → test → build → `pnpm audit --prod --audit-level high`); `.github/workflows/evals.yml` (manual placeholder); `infra/render.yaml` (`herbproof-api`, free, health `/api/health`); `docs/deploy.md` (Vercel settings, Render, Neon, no keep-alive pinger).
Local checks: `pnpm audit --prod --audit-level high` → no known vulnerabilities; `node apps/api/dist/main.js` (NODE_ENV=production) serves `/api/health` and `/api/ready` → 200.
Tests: lint ✓ typecheck ✓ unit+integration ✓ (shared 35, api 16) · build ✓ · CI: see the next entry.
Deviations: Render build adds `--prod=false` + `generate`; CI Postgres on 5433; see Deviations.
Design drift: none
CI: green on branch `p05-ci`, run 47365648334 (lint, typecheck, migrate, test, build, audit all ✓) after two fixes (Turborepo strict env mode; `next typegen` before web lint). `main` fast-forwarded to the branch.
Next: P10 (chapter 02, core platform)

## 2026-12-04 · Day 1 summary
Prompts done: P00–P05 (chapter 01 complete).
Tests: lint ✓ typecheck ✓ unit ✓ integration ✓ (shared 35, api 16) · web build ✓ · CI ✓
Blockers: none.
Next: P10

## 2026-12-04 · Day 2 work (started early)

### P10 · Full data model (schema + migrations + DB guards)
Changes: `schema.prisma` with every SDD §9.2 table (41 tables incl. Better Auth identity, `story_runs`, `site_counters`) and 27 enums; migration `20261204153539_domain` (Prisma DDL + hand-written CHECKs on every `*_g`, `partner_link` ordered pair, locale/theme CHECKs, partial unique `spec_one_approved`, partial index on open flags, `audit_event` append-only trigger, `result_set`/`result` R3 triggers); migration `20261204153924_guard_errcodes`; `packages/shared/src/enums.ts` (27 enums as `as const` + unions, generated from the schema); tests `db-guards.test.ts` (12) and `enums.test.ts` (shared ↔ Prisma enum parity, 28).
Tests: lint ✓ typecheck ✓ unit+integration ✓ (shared 35, api 54) · build ✓ · acceptance: migrations apply to a clean DB (each test run drops the :5433 schema and replays them); guard tests pass; a `--create-only` drift check produced an empty migration (Prisma doesn't fight the hand-written guards), deleted unapplied.
Deviations: identity tables in P10; extra enums/guards; `guard_errcodes` migration; TRUNCATE note for P95; see Deviations.
Design drift: none
Next: P11

### P11 · Auth (Better Auth on Express 5)
Changes: `better-auth@1.7.29`; `src/auth/betterAuth.ts` (Prisma adapter, email+password min 12, cookie cache 300 s, trustedOrigins, lax/httpOnly/secure-in-prod cookies, `locale` + `voiceEnabled` additional fields, uuidv7 ids, reset → log + notification); `src/auth/session.ts` (`req.ctx = { requestId, user|null }`); `src/core/originCheck.ts`; `app.ts`: origin check → sign-in limiter → `app.all('/api/auth/*splat', toNodeHandler(auth))` (before `express.json()`) → … → session middleware; `test/auth.test.ts` (11).
Tests: lint ✓ typecheck ✓ unit+integration ✓ (shared 35, api 65) · acceptance: through the Next rewrite `localhost:3000/api/auth/sign-up/email` → 200, `sign-in/email` → 200 + session cookie, `get-session` with the cookie → same user; no Origin → 403 `E_FORBIDDEN`.
Deviations: CLI name, extra config, reset delivery per org, origin check before auth, lint `^build` fix; see Deviations.
Design drift: none
Next: P12

### P12 · Command registry core (the spine)
Changes: `src/core/command/{types,registry,defineCommand,defineQuery,runner,http,confirmation,manifest}.ts`, `src/core/{canonical.ts, audit/auditLog.ts, idempotency/idempotency.ts, codes/codeGenerator.ts, authz/{roles,policies,orgContext}.ts}`, `src/modules/index.ts`, `scripts/emit-manifest.ts`, `packages/shared/src/commands/manifest.ts`; `app.ts` mounts the generated router after the session middleware; `main.ts` sweeps expired idempotency keys on boot (plus a daily request-triggered sweep).
Tests: lint ✓ typecheck ✓ unit+integration ✓ (shared 35, api 100: runner 16 covering every step incl. replay, mismatch, concurrent key, audit count, rollback, no-audit refusal, RESERVED/WRITE via Copilot; http 11 incl. 401/403/400/404, replay, GET coercion, 60/min → 429; code generator 5; idempotency 2; manifest freshness 1) · build ✓ · acceptance: `POST /api/cmd/test.echo` without a session → 401 (with the app Origin).
Deviations: scope option, idempotency race handling, runner extras, upsert counter, policies now, manifest details; see Deviations.
Design drift: none
Next: P13

### P13 · Organisations, membership, invites, partners
Changes: `modules/org/{service,commands,queries}.ts`: commands `org.create` (USER scope), `org.update`, `member.invite`, `member.updateRoles`, `member.suspend`, `invite.accept` (USER scope), `partner.request`, `partner.respond`, `partner.revoke`; queries `me` (USER scope), `org.members`, `partner.list`; `routes/public.ts` (`GET /api/public/invites/:token`); `orgContext` sandbox rule; `policies.canSeeLot`; shared `errors.ts` + `schemas/org.ts`; manifest regenerated (9 commands, 3 queries).
Tests: lint ✓ typecheck ✓ unit+integration ✓ (shared 35, api 123: org 22 incl. invite lifecycle expired/reused/wrong-email/unknown, public preview, no token in storage/audit, last-admin guard, suspension, partner request→accept→revoke→re-request, sandbox isolation, canSeeLot, and a registry-driven matrix: a non-member gets 403 on all 9 org-scoped commands/queries; error-code parity 1) · build ✓
Deviations: kind→role map, new error codes, last-admin guard, invite/partner details, sandbox rule, shared schemas, audit org override, single-segment names; see Deviations.
Design drift: none
Next: P14 (Copilot spike + first deploy; decision day)

### P14 · Copilot spike + first deploy (decision day)
Decision: **Option A, LangGraph JS in-process behind our own AG-UI adapter** (ADR-0004); Option B (BuiltInAgent) is the documented fallback with triggers.
Changes: `apps/api/src/copilot/spike/` (runtime bridge before `express.json()`, session-checked, 256 KB cap; `me_summary` READ tool via the registry's `me`; Option B `BuiltInAgent`; Option A 3-node StateGraph with `interrupt()` + `PostgresSaver` schema `langgraph`); `apps/web/src/app/[locale]/app/` temporary spike page; `DIRECT_URL`; security overrides; ADR-0004 and ADR-0006 filled in; `docs/deploy.md` with live settings.
Deploy: Neon `herbproof` (`main`, `dev`), Render `herbproof-api` (https://herbproof-api.onrender.com, health `/api/health`), Vercel `herbproof` (https://herbproof.vercel.app).
Tests: lint ✓ typecheck ✓ unit+integration ✓ (shared 35, api 123) · build ✓ · audit: no unignored high/critical · CI ✓ (commit 9fdefa6).
Acceptance: on https://herbproof.vercel.app a signed-in user's Copilot request streams progressively (RUN_STARTED 0.9 s → tool 2.4 s → text 4.4–5.3 s) and answers from `me_summary`; cookies `HttpOnly; Secure; SameSite`; `/api/copilotkit` without a session → 401. Locally the same in a browser (`CopilotSidebar`), plus Option A interrupt → resume across two requests. One test user `p14-deploy-check-…@test.local` exists in production.
Deviations: model, web package, spike page, SSE fix, telemetry off, security pins + one ignored advisory, DIRECT_URL, Render build, secrets via dashboard, Gemini limits pending; see Deviations.
Design drift: none (spike page is not a designed screen)
Next: chapter 03 (P20). Chapter 01–02 report: `docs/reports/chapters-01-02.md`.

## 2026-12-05 · Chapter 03

### P20 · Catalog: materials, specs, versions, parameters, compare
Changes: `modules/catalog/{service,commands,queries}.ts`: commands `material.create`, `spec.create`, `specVersion.createDraft` (DRAFT; copies latest parameters), `specVersion.updateDraft` (DRAFT; wholesale parameter replace, limit rules, unique codes, optimistic concurrency), `specVersion.approve` (**RESERVED**, QA; retires the previous APPROVED in the same tx; ≥ 1 REQUIRED parameter), `specVersion.retire`; queries `material.search`, `spec.list`, `spec.get`, `spec.compare`; `demoLabel` on demo versions; shared `schemas/catalog.ts` + `decimal.ts`; migration `catalog_search` (pg_trgm); manifest regenerated.
Tests: lint ✓ typecheck ✓ unit+integration ✓ (shared 43, api 147: catalog 14 incl. limit validation, stale rowVersion, one-draft rule, approve retires previous, deterministic unique-index race → `E_CONFLICT_VERSION`, same-draft double approve, Copilot can't approve (R11), compare added/removed/changed, demo label, other org → not found (R12); the non-member matrix now covers the catalog too) · build ✓
Deviations: search details, exact decimals, one draft + optimistic concurrency, conditional approve, global materials, test approach; see Deviations.
Design drift: none
Next: P21

### P21 · Sites
Changes: `modules/sites/commands.ts` (`site.create`, `site.update`, `site.list`; roles ORG_ADMIN/COLLECTOR/PROCESSOR; own org only), `packages/shared/src/geo/states.ts` (28 states + 8 UTs), `schemas/sites.ts` (inputs, owner DTO with coordinates, strict public DTO + `toPublicSite`), web `siteType` labels in en/hi/mr; manifest regenerated.
Tests: lint ✓ typecheck ✓ unit+integration ✓ (shared 43, api 156: sites 6 incl. coordinates never in the public view, precision, state list, paired coordinates, other org → not found, lab role → 403; non-member matrix now covers sites) · build ✓
Deviations: public view contract, coordinate rules, labels in web messages; see Deviations.
Design drift: none
Next: P22

### P22 · Lots: draft → submit → amend
Changes: `modules/lots/{dto,commands,queries}.ts`: `lot.createDraft`, `lot.updateDraft`, `lot.discardDraft` (DRAFT tier), `lot.submit` (WRITE; `nextCode('LOT')`, ACTIVE, `initial_qty_g`, CREATE operation as lineage root), `lot.amend` (declaration fields only); queries `lot.list` (status/material/site/alert/q filters, stable cursor, DEPLETED hidden by default), `lot.get` (derived alert, counts per tab), `lot.history` (newest first); DTOs with `qtyG` string + `qtyKg` 3 decimals; shared `schemas/lots.ts`, `dates.ts`; migration `lot_declaration`; `withTx` limits; manifest regenerated.
Tests: lint ✓ typecheck ✓ unit+integration ✓ (shared 43, api 179: lots 15 incl. R3 on submitted lots (updateDraft/discard → `E_LOT_NOT_USABLE`, DB check on code), 10 parallel submits → 10 unique consecutive codes, submit refuses unconfirmed values, amendment rows + audit + history, quantity amend message, list filters, cursor stable with inserts between pages, other orgs → not found) · build ✓
Deviations: table additions, submit confirmation, draft rules, amend rules, visibility, transaction limits; see Deviations.
Design drift: none
Next: P23

### P23 · Evidence uploads (Postgres blob storage)
Changes: `core/storage/{StoragePort,postgresBlobStorage,s3Storage,index}.ts`; `modules/evidence/{service,commands}.ts` (`evidence.upload`, `evidence.supersede`, sniffing, file-name hygiene, link checks, sandbox cap 50); `routes/evidence.ts` (busboy streaming upload, download); shared `schemas/evidence.ts`; migration `evidence_blob_mime` (+ CHECKs); `canonical.ts` bytes → digest; `busboy@1.6.0`; manifest regenerated.
Tests: lint ✓ typecheck ✓ unit+integration ✓ (shared 43, api 192: evidence 11 incl. wrong magic bytes → 400, exactly 5 MB ok / 5 MB + 1 → 400 with no rows, foreign org download → 403, attach to another org's lot → 404, sha256 + blob stored, digest-only audit, idempotent replay, supersede keeps the old file, sandbox cap message, sniffing PDF/PNG/JPEG/WebP, file-name cleaning) · build ✓ · audit ✓
Deviations: route exception, bytes digest, schema + CHECKs, limits, access rules, supersede, S3 stub; see Deviations.
Design drift: none
Next: chapter 03 report, then P30 (chapter 04)

### Owner change · storage budget
Changes: migration `storage_budget`, `core/storage/budget.ts` (reserve/release/usage), upload path reserves before writing, `storage.usage` query, env `EVIDENCE_TOTAL_BUDGET_MB=400` / `EVIDENCE_ORG_QUOTA_MB=50` / `EVIDENCE_SANDBOX_POOL_MB=100` (env schema, `.env.example`, `render.yaml`), error codes `E_STORAGE_FULL` / `E_ORG_QUOTA` (API + shared + web messages en/hi/mr), ADR-0006, SDD §9.2/§17.
Tests: storage-budget 6 (usage, org quota with full rollback, org-quota race → exactly one succeeds, shared sandbox pool, global-budget race across two orgs, release never below zero) + evidence 11 still green.

### Owner change · strict public lot view
Changes: shared `PublicLotDTO`, `toPublicLot`, `LotView`, `view` discriminator on `LotDTO`; API `toLotDTO` (own only) + `toLotView` (own vs shared) used by `lot.list` / `lot.get`.
Tests: public-lot 4 (unit: no personal data even from a full row; stray fields fail at top level and nested; integration: the declaring org sees `OWN`, a partner holding the lot after a transfer sees only `SHARED` from `lot.get` and `lot.list`, with no names, notes, site name or coordinates anywhere in the JSON) + lots 15 green.

## 2026-12-05 · Chapter 04

### P30 · Mass balance + merge / split / process + lineage edges
Changes: shared `massBalance.ts` (`checkBalance`, `allocateProportionally`), `schemas/operations.ts`; TypedSQL `prisma/sql/lockLotsForUpdate.sql` + `db/typed.ts`; `modules/operations/{ledger,service,commands}.ts` (`operation.merge`, `operation.split`, `operation.process` with ConfirmCard previews and `criticalFields`); `core/metrics/lockTiming.ts` + runner hook; CI migrates before lint; `fast-check@4.11.0`; manifest regenerated.
Tests: lint ✓ typecheck ✓ unit+integration ✓ (shared 49, api 238: ledger 12, property test 1,000 runs (10,000 runs locally ✓ in ~5 s), operations 20: merge/split/process happy paths with edges + audit counts, R1 over-consume, R2 `E_MASS_BALANCE` with `diffG`, R6 for DRAFT/QUARANTINED/REJECTED/DEPLETED/IN_TRANSIT/recalled, stranger → not found, originated-but-shipped → `E_NOT_HOLDER`, roles, preview, DB property (15 runs), 10 concurrent splits → exactly 4 OK + 6 R1 refusals, emptied lot → R6, merges racing for one lot, 20 mixed concurrent ops with no deadlock and mass conserved) · build ✓ · audit ✓
Lock-hold p95 under contention: 51–71 ms (see Deviations).
Deviations: ledger design, ReadCommitted, TypedSQL/CI order, rule details, shared balance, lock timing; see Deviations.
Design drift: none
Next: P31

### P31 · Transfers
Changes: shared `schemas/transfers.ts`; `modules/transfers/{dto,commands,queries}.ts` (`transfer.dispatch`, `transfer.cancel`, `transfer.receive`, `transfer.list`, `transfer.get`, all with previews/`criticalFields` where they write); `core/notify/notify.ts`; manifest regenerated.
Tests: lint ✓ typecheck ✓ unit+integration ✓ (shared 49, api 258: transfers 15 — no/PENDING/REVOKED partner → `E_PARTNER_REQUIRED`, dispatch to IN_TRANSIT + TR code + notify, R6 refusals, foreign lot, self-dispatch, receive math 185 → 180 + 4 + 1 short with RECEIVE op + transit losses + sender notification + holder change, clean receipt, over-receipt, double receive sequential + concurrent → conflict, only receiver receives, evidence check, cancel by sender only, cancel after receipt rejected, cancel racing receive, list/get by direction and code, receiver's shared lot view, roles; the non-member 403 matrix picked up all five automatically) · build ✓
Deviations: rules, receive operation, notifications, DTO; see Deviations.
Design drift: none
Next: P32

### P32 · Tenant-isolation matrix (R12, R15)
Changes: `test/isolation.matrix.test.ts` (orgs A, B, C + investigator I; 44 registry entries = 100% coverage, asserted both ways), `test/helpers/noLeak.ts` (`expectNoLeak`, `errorBody`); evidence attach rule tightened (R15).
Tests: lint ✓ typecheck ✓ unit+integration ✓ (shared 49, api 333: matrix 75 = coverage 1 + C over all 44 entries + investigator 1 + investigator over 28 deny entries + partner 1) · build ✓
Deviations: R15 evidence fix, matrix design, partner identity allowance; see Deviations.
Design drift: none
Next: P40 (chapter 05), after the owner reviews the chapter 04 report

## 2026-12-05 · Owner change before chapter 05

### Code allocation before lot locks (ADR-0011)
Changes: `core/codes/codeGenerator.ts` (`allocateCodes`, `CodeBook`, `CodeCursor`), runner step 5b, `codes` on `CommandDef`; `lot.submit`, `operation.merge/split/process`, `transfer.dispatch/receive` declare their codes; SDD v1.4.2 (§9.1, §9.2, §29); ADR-0011.
Tests: lint ✓ typecheck ✓ unit+integration ✓ (+4 allocation tests, incl. a guard that no module calls `nextCode(`) · build ✓
Benchmark: see Deviations (p95 86–99 → 65–73 ms, interleaved).
Next: P40

## 2026-12-05 · Chapter 05

### P40 · Samples and test orders
Changes: shared `schemas/lab.ts`; `modules/lab/{dto,samples,testOrders,queries}.ts` (`sample.create`, `sample.send`, `testOrder.request`, `testOrder.retest`, `testOrder.accept`, `testOrder.reject`, `sample.list`, `testOrder.list`, `testOrder.get`); `applyPlan` counts samples; `test/helpers/world.ts`; matrix entries; manifest regenerated.
Tests: lint ✓ typecheck ✓ unit+integration ✓ (shared 49, api 375: lab-orders 13 — SAMPLE op balance, sample > lot qty, R6, depletion, roles, pinned APPROVED version + notify, DRAFT/RETIRED → `E_SPEC_NOT_APPROVED`, non-partner lab, non-lab org, foreign spec, form mismatch, in-house lab, accept/reject + conflict, accept by requester → 403 / stranger → 404 / wrong role, reject reason, send rules, retest, tabs + lab visibility; matrix 91 over 53 entries) · build ✓
Deviations: see Deviations (P40).
Design drift: none
Next: P41

### P41 · Result sets, segregation of duties, amendments
Changes: shared result-set schemas (`ResultInput`, `ResultSetDTO`, …); `modules/lab/resultSets.ts` (`resultSet.saveDraft`, `.submit`, `.return`, `.sign` RESERVED, `.startAmendment`) and query `resultSet.get`; matrix entries; manifest regenerated.
Tests: lint ✓ typecheck ✓ unit+integration ✓ (shared 49, api 404: lab-results 11 — v1 + order IN_PROGRESS, replace + stale editor, foreign parameter, requester can't enter, not-tested rules, CoA rule + submit + order SUBMITTED, return flow, **R4** with a dual-role user, **R11** Copilot sign → `E_RESERVED_HUMAN_ONLY`, tech/other-org can't sign, **R3** DB trigger refuses update/delete of a signed set and its results, racing signatories, amendment keeps v1 SIGNED until v2 is signed then SUPERSEDED with the order SIGNED throughout, requester never sees drafts; matrix 103 over 59 entries) · build ✓
Deviations: see Deviations (P41).
Design drift: none
Next: P42

### P42 · Spec evaluator
Changes: pure `modules/lab/evaluator.ts` + shared `EvaluationDTO` / `ResultSetEvaluateInput` (part 1, `4a6ea64`); query `resultSet.evaluate`; `core/decimal.ts` (`decimalToString`); matrix entry; manifest regenerated.
Tests: lint ✓ typecheck ✓ unit+integration ✓ (shared 49, api 453: evaluator 41 (34 single-parameter table cases covering every branch + overall + rule strings), decimal 1, evaluate 5 — PASS, FAIL, **R9** pinned version used after a stricter v2 is approved, REQUIRED without result → MISSING → INCOMPLETE, draft preview lab-only / requester sees no unsigned set / stranger nothing; matrix 105 over 60 entries) · build ✓ · audit ✓
Deviations: see Deviations (P42).
Design drift: none
Next: chapter 05 report, then P45 (chapter 06) after owner review

## 2026-12-06 · Owner requests before chapter 06
- **SDD v1.4.2 additions** (`e3bd494`): §12.6 "< LOQ" vs MIN (and RANGE's lower bound) and the INCONCLUSIVE fall-backs; §9.2 test-request rules (material **and form** match, sample ownership, in-house lab, retest pinning); change-log rows 2–3.
- **Disk cleanup (D:), HerbProof only:** before 8.8 GB free → after **9.2 GB** (343 MB freed). `docker system df`: images 844 MB (postgres:16-alpine for HerbProof, postgres:17-alpine for spring-boot, both in use), 3 containers 49 kB, 15 volumes 1.3 GB (other projects' volumes untouched), build cache 0 B. Done: `docker builder prune -f` (0 B), `docker image prune -f` (no dangling images), removed HerbProof's two stopped compose containers (named volume `herbproof_herbproof-db`, 68 MB, kept; recreate with `docker compose up -d`), `pnpm store prune` (1 package), deleted `.turbo` (115 MB), `apps/web/.next` (229 MB), per-package `.turbo` and `test-results`. Not touched: `D:\Tools\cache
pm` (648 MB, the launcher's npm cache), the pnpm store (1.6 GB, shared by hard links with `node_modules`).
- **Where D: actually goes (read-only survey):** `D:\DockerDesktopWSL` 31 GB although Docker uses ~2.2 GB: the WSL virtual disk grows but doesn't shrink by itself, so compacting it (owner action, admin, affects all projects' Docker data without deleting it) would likely return ~25 GB. Also `SteamLibrary` 59 GB, `D:\Projects` 9.2 GB.
- **Correction:** local and CI Postgres is **16** (`postgres:16-alpine`, SDD §8); only production (Neon) is 18. The chapter 04/05 reports and ADR-0011 said "local Postgres 18"; fixed.

## 2026-12-06 · Chapter 06

### P45 · QA reviews, dossier, decision, quarantine
Changes: shared `schemas/qa.ts`; `modules/qa/{dto,dossier,commands,queries}.ts` (`qa.openReview`, `qa.decide` RESERVED, `qa.releaseQuarantine` / `qa.rejectQuarantine` RESERVED, `qa.list`, `qa.dossier`); `prisma/sql/lineageUpstream.sql`, `modules/lineage/{service,shares}.ts`; `applyPlan` output statuses; ADR-0009; matrix entries; manifest regenerated.
Tests: lint ✓ typecheck ✓ unit+integration ✓ (shared 49, api 486: qa 13 — open defaults/transfer link/one open review, open requirements, dossier contents + no private origin data + foreign org, hash stable/changes, merged origins 75.1/24.9 %, decide into child lots + DEPLETED parent + snapshot + notify + no second decision, **R5** sums incl. partial review, changed-dossier refusal, **R13** declarer / submitter / source declarer, **R11** Copilot refusal + manifest tier, quarantine release/reject + R13; shares 3; matrix 116 over 66 entries) · build ✓
Deviations: see Deviations (P45).
Design drift: none
Next: P46

### P46 · Lineage CTEs, recall impact, investigations, recall
Changes: TypedSQL `lineageDownstream.sql`, `recallImpact.sql` (with `lineageUpstream.sql` from P45); shared `schemas/lineage.ts`; `modules/lineage/{queries,commands,cache,service,shares}.ts` (`lineage.trace`, `lineage.recallImpact`, `investigation.raise`, `investigation.clear`, `lot.recall` RESERVED); `core/command/afterCommit.ts` + runner hook; invalidation in operations, transfers, QA; migration `disable_jit`; matrix entries; manifest regenerated.
Tests: lint ✓ typecheck ✓ unit+integration ✓ (shared 49, api 512: lineage 10 — upstream shares 100/100/100/66.7/33.3, downstream shares, depth truncation, foreign redaction + no private data + stranger not found, impact set + counts + redaction, cache stale-until-commit then refreshed, after-commit only on commit, **R15** raise changes no status/qty (state snapshot) + notifications with trace link + audits + alert, raise rights, clear by holder / raiser / root, recall RESERVED + holder only + terminal + R6 refusal + skipped by later raises; perf 1; matrix 126 over 71 entries) · build ✓
Perf: trace p95 68–71 ms, recall impact p95 39–40 ms (2,000-lot DAG; see Deviations).
Deviations: see Deviations (P46).
Design drift: none
Next: P47

### P47 · Passport, notifications, My Work queues
Changes: shared `paramGroups.ts`, `schemas/passport.ts`; `modules/passport/{slug,service,commands}.ts` (`passport.publish`, `passport.revoke`), public routes passport + live-lot (`prisma/sql/latestSandboxLot.sql`); `modules/notifications/{visibility,queries,commands}.ts` (`notification.list`, `.markRead`, `.markAllRead`); `modules/mywork/queries.ts` (`mywork.queue`); `toPublicLotView`; migration `passport_issuer`; matrix entries; manifest regenerated.
Tests: lint ✓ typecheck ✓ unit+integration ✓ (shared 49, api 537: passport 11 — slugs, exact whitelist key set + cache header, no private data / quantities / raw values, group summary inherited through the QA disposition + origin + process, investigation date, strict DTO, publish/revoke/republish rules; notifications ordering + paging + role targeting + mark; My Work section keys per role + multi-role merge + counts ≤ 5 + banner; live lot sandbox-only; matrix 134 over 77 entries) · build ✓ · audit ✓
Deviations: see Deviations (P47).
Design drift: none
Next: chapter 06 report; P48 (chapter 07) after owner review
