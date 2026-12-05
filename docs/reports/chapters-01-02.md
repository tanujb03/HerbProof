# HerbProof: report for chapters 01–02 (P00–P14)

> Period: 4–5 Dec 2026 (planned 10–12 Dec; work started early). Written for the owner to verify direction and decisions against `docs/SDD.md` and the promptbook, by itself or with another Claude chat. Every claim below is backed by the repo (`docs/progress.md`, `docs/adr/`, commits) or a run I did; where something is pending or uncertain, it says so.

## 1. Summary
- **Done:** chapter 01 Setup (P00–P05) and chapter 02 Core platform (P10–P14). 18 commits on `main`, all authored `Tanuj <bhidetanuj@gmail.com>` with no AI attribution trailers.
- **Status:** lint, typecheck, build green; tests **158 passing** (shared 35, api 123) against real Postgres; GitHub Actions CI green on every code commit since P11 (one red run on P10, fixed in P11; see §6).
- **Deployed (free tiers):** web https://herbproof.vercel.app · API https://herbproof-api.onrender.com · DB Neon `herbproof` (Singapore). A signed-in user can chat with the Copilot spike there and gets a streamed, registry-backed answer.
- **Key decision:** Copilot wiring **Option A** (LangGraph JS in-process with `interrupt()` + Postgres checkpoints, behind our own AG-UI adapter), with Option B as a documented fallback (ADR-0004).
- **Owner decisions taken (all recorded):** test DB rebuilt by "drop + deploy" instead of `prisma migrate reset`; one zod advisory ignored with a mitigation; Node 24 per-project via launcher (system Node 22 kept); same GitHub repo for everything.
- **Owner to-dos:** read Gemini free-tier limits in AI Studio and set `COPILOT_GLOBAL_DAILY_CAP` (§8).

## 2. Environment and toolchain
| Item | Value | Why |
|---|---|---|
| Node | 24.23.0 LTS, portable in `D:\Tools\node` | Owner wanted D:; system Node 22 is needed by another project, so HerbProof gets Node 24 only through the `herbproof` / `herbproof-shell` launchers in `D:\Tools\bin`. `engines.node >=24` guards against the wrong Node. |
| pnpm | 11.29.0 | pnpm 12's unsigned native `pnpm.exe` is blocked by Windows Device Guard; 11.x is JS. |
| TypeScript | 6.0.3 | npm `latest` is 7.0 (native Go compiler), which typescript-eslint doesn't support yet (<6.1). |
| Git hooks | simple-git-hooks (pre-commit lint-staged, pre-push typecheck) | `lefthook.exe` blocked by Device Guard; same hooks, pure JS. |
| Local Postgres | Docker: dev on host **5434**, test on **5433** (tmpfs) | Host 5432 is taken by a native PostgreSQL 18 service from another project (untouched). |
| Prisma | 7.10.1 (pinned) | npm `latest` is an 8.0 RC; the SDD specifies Prisma 7. |
| Next.js / React | 16.5.0 / 19.3.1 | Current stable. |
| CopilotKit / LangGraph | 1.91.0 / `@langchain/langgraph` 1.7.7 | Read current docs via context7 before installing. |
| Machine notes | C: ~5.7 GB free (99% full), RAM ~3.4–5.8 GB free (shared with another Claude session) | Caches and Docker data live on D:. |

## 3. What was built, prompt by prompt
### Chapter 01: Setup
**P00 Orientation.** Installed `.claude/commands` (`/run-prompt`, `/check-rules`, `/day-end`, `/verify-ui`), `.claude/settings.json` (all commit/PR attribution off), `.mcp.json` (context7). Repo-local git identity. ADR stubs 0001–0010. `docs/progress.md` with Environment + "My understanding".

**P01 Monorepo.** pnpm workspaces + Turborepo; `packages/tsconfig` (base/node/next: strict, `noUncheckedIndexedAccess`), `packages/eslint-config` (typescript-eslint strict-type-checked + import order; `next` adds Next + react-hooks), `packages/shared` with integer-gram unit converters (`kgToGrams`, `gramsToKgString`, `quintalToGrams`) parsing decimal strings, never floats (35 tests). Prettier, `.editorconfig`, `.gitattributes` (LF).

**P02 API skeleton.** Express 5, ESM. zod-validated env (prints a key/problem table, never values, then exits), pino with redaction (cookies, auth headers, passwords), `AppError` + error catalog + handler (`{ ok:false, error }`), middleware in the exact order from `apps/api/CLAUDE.md`, `/api/health`, uuidv7 `X-Request-Id`, graceful SIGTERM.

**P03 Database.** Docker Compose (dev + test), Prisma 7 with `prisma.config.ts` + `@prisma/adapter-pg` (pool max 5), `withTx` retrying serialization failures/deadlocks (tested with a real SERIALIZABLE conflict), `/api/ready` (DB ping), test harness: each run rebuilds the :5433 test DB; tables truncated between files.

**P04 Web skeleton.** Next 16 App Router under `src/app/[locale]/`, next-intl (`en`/`hi`/`mr`, `as-needed` prefix, `NEXT_LOCALE` cookie, `next/root-params` per current docs), typed messages, TanStack Query provider (30 s stale, 1 retry), same-origin `/api/*` rewrite, temporary scaffold page showing the health JSON (verified in a browser).

**P05 CI + deploy descriptors.** GitHub Actions: install → lint → typecheck → Postgres 16 → migrate → test → build → `pnpm audit --prod --audit-level high`. `.github/workflows/evals.yml` placeholder, `infra/render.yaml`, `docs/deploy.md` (explicitly **no keep-alive pinger**), `.nvmrc`. CI green on a branch before merging.

### Chapter 02: Core platform
**P10 Data model.** Every SDD §9.2 table (41) and 27 enums in `schema.prisma`; BIGINT grams; uuid ids generated in app; `timestamptz` everywhere; real FKs (except deliberately polymorphic ids and `audit_event`). Hand-written migration guards: `CHECK (>= 0)` on every `*_g`, ordered partner pairs, one APPROVED spec version per spec (partial unique), open-flag partial index, **append-only `audit_event` trigger (R7)**, **signed `result_set` immutable except SIGNED→SUPERSEDED, and its results frozen (R3)**. Shared enums mirrored client-side with a parity test.

**P11 Auth.** Better Auth 1.7.29 (email + password, min 12 chars, Postgres sessions, uuidv7 ids, `locale`/`voiceEnabled` fields with validation), mounted **before `express.json()`**; CSRF Origin check on every mutating request; 5/min/IP sign-in limit; session → `req.ctx`; password reset = server log + in-app notification (no paid email). Verified sign-up/sign-in through the Next rewrite.

**P12 Command registry (the spine).** `defineCommand`/`defineQuery` register into one registry; `runCommand` does validate → roles → tier (RESERVED via Copilot refused, **R11**; Copilot WRITE needs a confirmation token, fail-closed stub until P75, **R14**) → idempotency (**R8**, safe under concurrent duplicates) → one transaction (policy, handler, **one audit row per entity, R7**, idempotency store) → receipt. Generated routes `POST /api/cmd/:name`, `GET|POST /api/q/:name` with session (401), `X-Org-Id` + active membership (403), `Idempotency-Key` for WRITE/RESERVED (400), 60 commands/min/user. Code generator `LOT-2026-000123` (Asia/Kolkata year, concurrency-safe). Client-safe command manifest generated into `packages/shared` and checked for freshness by a test.

**P13 Organisations.** Commands `org.create`, `org.update`, `member.invite` (token: 32 random bytes, only sha256 stored, never audited), `member.updateRoles`, `member.suspend`, `invite.accept` (single use, expiry, email match), `partner.request/respond/revoke` (ordered pairs); queries `me`, `org.members`, `partner.list`; public `GET /api/public/invites/:token`. Sandbox users can't create real orgs or mix with real orgs. `canSeeLot` per SDD §4.4. A **registry-driven test proves a non-member gets 403 on every org-scoped command and query (R12)**, so new commands are covered automatically.

**P14 Copilot spike + first deploy.** CopilotKit v2 runtime inside Express at `/api/copilotkit` (session-checked, raw body, 256 KB cap); one READ tool `me_summary` running the registry query `me`; Option B (BuiltInAgent) and Option A (3-node LangGraph with `interrupt()`, Postgres checkpoints in schema `langgraph`) both working; temporary `/app` page with `CopilotSidebar`. Found and fixed SSE buffering through the Next rewrite. Deployed Neon + Render + Vercel and verified streaming on the live URL. ADR-0004 (decision) and ADR-0006 (verified free-tier numbers) written.

## 4. Rules R1–R15: where each stands
| Rule | Status after P14 | Evidence |
|---|---|---|
| R1 no over-consumption | Not yet (operations come in P30) | — |
| R2 exact mass balance | Not yet (P30); integer-gram units ready | `packages/shared/src/units.ts` + tests |
| R3 no in-place update of signed/decided | **DB-enforced for result sets/results** (triggers + 6 tests); lots/reviews come with their commands | `db-guards.test.ts` |
| R4 signer ≠ submitter | Not yet (P41) | — |
| R5 disposition sum | Not yet (P45) | — |
| R6 unusable lots | `assertUsable` implemented; tests come with operations (P30) | `core/authz/policies.ts` |
| R7 one audit event per entity, same tx; append-only | **Enforced + tested** (runner count test, rollback test, no-audit refusal, DB trigger) | `runner.test.ts`, `db-guards.test.ts` |
| R8 idempotency | **Enforced + tested** (replay, mismatch, concurrent same key, HTTP) | `runner.test.ts`, `http.test.ts` |
| R9 pinned spec evaluation | Not yet (P42) | — |
| R10 Copilot tools filtered by roles | Runner role check in place (Copilot holds the user's roles); tool filtering comes in P74 | `runner.ts` |
| R11 RESERVED refused via Copilot | **Enforced + tested** in the runner | `runner.test.ts` |
| R12 tenant isolation | **Org commands covered by a registry-driven 403 matrix**; sandbox isolation tested; extends to every new module | `org.test.ts` |
| R13 creator can't decide QA | Not yet (P45) | — |
| R14 Copilot WRITE needs a token | **Fail-closed**: every Copilot WRITE refused until P75 implements the HMAC token | `confirmation.ts`, `runner.test.ts` |
| R15 cross-org effects limited | `canSeeLot` implemented + tested; flags/recall later | `org.test.ts` |

## 5. Decisions (with reasons)
1. **Copilot = Option A** (ADR-0004): LangGraph's `interrupt()` + Postgres checkpointer is the exact shape of §15.4/§15.6 (server-held confirm token never reaches the model). Fallback triggers to Option B are written down.
2. **Free-tier stack verified** (ADR-0006): Render 15-min spin-down / ~1 min wake / 750 h; Neon 100 CU-h, 1 GB, 5 GB egress, scale-to-zero 5 min; Vercel 120 s proxied-request timeout bounds a Copilot turn; Gemini free tier uses prompts to improve Google products (privacy notice needed).
3. **Model `gemini-3.5-flash`**: fastest free model in a live probe (~4 s); `gemini-2.5-flash` is closed to new users.
4. **Scope on commands** (`ORG` default, `USER` for `org.create`/`invite.accept`/`me`) so org-less actions work without weakening org checks.
5. **Kind → role mapping** on org creation (LAB gives LAB_TECH + LAB_SIGNATORY; R4 still separates them per action) and **last-admin protection**.
6. **New error codes**: `E_ALREADY_EXISTS`, `E_LAST_ADMIN`, `E_INVITE_EXPIRED`, `E_INVITE_USED`, `E_INVITE_EMAIL_MISMATCH` (mirrored in `packages/shared/src/errors.ts`, parity-tested).
7. **SSE fix**: `Cache-Control: no-cache, no-transform` on streams (gzip in front of the API buffered them).
8. **Secrets never pass through the agent**: `.env` is never read; production secrets were entered by the owner in dashboards; Render generated the auth secrets.

## 6. All deviations from the prompts (complete list; details in `docs/progress.md` → Deviations)
- P00: dated 4 Dec (not 10 Dec); Node/pnpm on D:; repo pre-existed; extra `attribution` setting.
- P01: TypeScript 6.0.3 (not 7); simple-git-hooks (not lefthook); root ESLint config; Prettier ignores owner docs; `quintalToGrams` allows 5 decimals.
- P02: env loads the repo-root `.env`; secrets required only in production; error→HTTP status map chosen; `cors` installed, unused.
- P03: dev DB on port 5434; Prisma pinned to 7.10.1; **test DB "drop + deploy" (owner decision)**; Turbo `generate` task; one shutdown path.
- P04: create-next-app's new defaults (Cache Components, React Compiler, AGENTS.md) turned off; `[locale]` segment + `next/root-params`; root `.env` for web; raw colours removed; API `dev` via `node --watch` (tsx watch hung under Turbo on Windows).
- P05: Render build installs dev deps and generates Prisma first; CI Postgres on 5433; action majors v6/v7; Turbo strict env vars declared; `next typegen` before web lint.
- P10: identity tables defined early (match Better Auth exactly); two extra enums; timestamptz/numeric types; real FKs; extra R3 guards (results frozen, SUPERSEDED terminal, no deletes); follow-up migration `guard_errcodes` (correct Postgres error code); **TRUNCATE gap noted for P95**.
- P11: new `auth` CLI name; uuidv7 ids + locale validator; reset notification per org; CSRF check before the auth handler; CI lint ordering fix.
- P12: command `scope`; idempotency race handling; output validation and no-audit refusal; upsert-based code counter; `assertHolder`/`assertUsable` implemented early; manifest details; bare curl gets 403 (CSRF) before 401.
- P13: kind→role map; new error codes; last-admin guard; invite and partner details; sandbox rule; shared zod schemas; audit org override; single-word names (`me`).
- P14: model choice; only `@copilotkit/react-core`; temporary `/app` spike page with hard-coded copy; SSE fix; telemetry off; security pins + **one ignored advisory (owner decision)**; `DIRECT_URL`; Render build command fix; secrets via dashboard; Gemini limits pending.

## 7. Security and privacy posture (so far)
- No secrets in git; `.env` protected from the agent; production secrets only in Render/Vercel dashboards.
- CSRF Origin check on all mutating requests (incl. auth); cookies `HttpOnly; Secure; SameSite=Lax` in production; sign-in 5/min/IP; global 300/min/IP; commands 60/min/user; helmet.
- Append-only audit and signed-result immutability enforced **in the database**, not just in code.
- Invite tokens stored as sha256 only and never audited.
- `pnpm audit --prod`: no unignored high/critical. Pinned: undici 6.29.2, @fastify/busboy 3.2.7, graphql-scalars 2.0.1, zod 4.6.7 for CopilotKit's runtime. **Ignored (owner decision): GHSA-mrhx-c7xc-m3w5** (zod 3 inside CopilotKit; zod 4 breaks its React UI), mitigated by a 256 KB body cap on `/api/copilotkit`; remove when CopilotKit moves to zod 4.
- Telemetry/analytics disabled: CopilotKit telemetry off; `@scarf/scarf` install pinger denied.
- Known gap for P95: `TRUNCATE audit_event` isn't blocked by the row trigger. Revoke TRUNCATE/DDL from the production DB role.

## 8. Open items and owner actions
| # | Item | Who | When |
|---|---|---|---|
| 1 | Read the free-tier RPM/RPD for `gemini-3.5-flash` at https://aistudio.google.com/rate-limit and set `COPILOT_GLOBAL_DAILY_CAP` ≈ 80% of RPD on Render | Owner | Before P78 (quota) |
| 2 | `/app` is a spike page (bare form, hard-coded English) | Agent | Replaced in P5x/P6x |
| 3 | Copilot spike code in `apps/api/src/copilot/spike/` | Agent | Becomes the real agent in P74–P76 |
| 4 | Production DB holds one test user `p14-deploy-check-…@test.local` (+ org "P14 Deploy Check Org") | Agent/owner | Remove with the sandbox reset tooling (P48) or keep as smoke-test account |
| 5 | Revoke TRUNCATE/DDL from the production DB role | Agent | P95 |
| 6 | Vercel serves functions from `iad1` (US) while API/DB are in Singapore; rewrites are edge-proxied, so impact is small, but setting the function region near India is worth checking | Agent | P95/P97 perf pass |
| 7 | Remove the ignored zod advisory when CopilotKit ships on zod 4 | Agent | Each CopilotKit upgrade |

## 9. How to verify (quick checklist)
- `git log --format='%an <%ae>'`: only the owner; no `Co-Authored-By`.
- `pnpm lint && pnpm typecheck && pnpm test` (needs Docker: `docker compose -f infra/docker-compose.yml up -d`).
- https://herbproof-api.onrender.com/api/health and `/api/ready` → `{"ok":true}` (first call after 15 min idle takes ~1 min).
- https://herbproof.vercel.app/app → sign up → ask "Which organisations am I in?" in the sidebar.
- Read ADR-0004 (decision + fallback triggers) and ADR-0006 (limits with sources and dates).
- Compare §4 with SDD §11 and §6 with your expectations; anything you disagree with is a quick change now and expensive later.

## 10. Next
Chapter 03 (P20–P23): catalog (materials, specs, spec versions + approve/retire/compare), sites, lots (draft → submit → amend), evidence uploads. The UI foundation (chapter 08) starts on 14 Dec, before the first screen.
