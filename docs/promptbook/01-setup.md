<!-- GENERATED from docs/promptbook/src/01-setup.md by tools/build-promptbook.py. Do not edit. -->
# Chapter 01 · Setup (Day 1, 10 Dec)

### P00 · Orientation and working agreements
**When:** Day 1, first thing · **SDD:** §1, §5, §8, §24, §28 · **Depends on:** nothing

**Goal:** load the plan into working memory and create the project's running logs. Write no product code.

**Read first:** `CLAUDE.md`, `docs/SDD.md` (whole), `docs/promptbook/00-README.md`, `docs/design/design-system.md` §1–§2.

**Do exactly this:**
0. Install the Claude Code project files: create `.claude/commands/`; copy `setup/dot-claude/commands/*.md` → `.claude/commands/`, `setup/dot-claude/settings.json` → `.claude/settings.json`, and `setup/mcp.json` → `.mcp.json` (see `setup/README.md`). Then ask the user to restart Claude Code so the slash commands and the settings (incl. `includeCoAuthoredBy: false`) load.
1. Run `node -v`, `pnpm -v`, `git --version` and `docker --version`. Record the versions in `docs/progress.md` under "Environment". If Node is below the active LTS (24.x) or pnpm is below 9, stop and tell the user.
2. Check `docs/progress.md` exists (the setup kit ships a template). Add today's heading `## 2026-12-10 · Day 1`.
3. Check `docs/adr/` has the template `0000-template.md`. Create empty stubs from it for ADRs 0001–0010 (titles in SDD §27.1), each with Status: Proposed.
4. **Git identity and GitHub repo (owner-only commits).**
   1. Ask the user for their git name, the email linked to their GitHub account, and their GitHub username (don't guess them).
   2. In the repo root:
      - `git init -b main` (skip if `.git` exists);
      - `git config user.name "<name>"` and `git config user.email "<email>"` (repo-local, so every commit is theirs);
      - `git config commit.gpgsign false` unless they use signing.
   3. Confirm `.claude/settings.json` has `"includeCoAuthoredBy": false`. Check the current Claude Code settings docs for the attribution option and disable every AI attribution it offers. From now on, **no commit message or PR body may contain `Co-Authored-By`, "Generated with" or any tool attribution.**
   4. If `git remote get-url origin` already works (the user created the GitHub repo themselves), do **not** create one: just confirm the remote URL with the user and push `main` (`git push -u origin main`) after the first commit. Otherwise, if `gh` is installed and authenticated as the user (`gh auth status`), run `gh repo create herbproof --public --source . --remote origin --description "Lot-level proof for Ayurvedic raw materials"`; if not, print the exact commands for the user to run and wait.
   5. Make the first commit `chore: initial setup kit (SDD, design, promptbook)` and push. Then verify with `git log -1 --format='%an <%ae>%n%B'` that the author is the user and the body has no trailer.
5. In `docs/progress.md`, add a short **"My understanding"** section of five bullets: what HerbProof is, the four hard constraints (free tier, finished product, Copilot as specified, deadline) and the rules R1–R15 by name only. The user reads this to check you understood.
6. Write nothing else.

**Acceptance:** `docs/progress.md` has Environment + My understanding; there are 10 ADR stubs; `git log` shows the user as author with no attribution trailer; `origin` points to the user's GitHub repo.
**Do not:** install packages, scaffold apps or edit the SDD.
**Commit:** `chore: orientation, progress log and ADR stubs [SDD §27]`

---

### P01 · Monorepo scaffold
**When:** Day 1 · **SDD:** §7, §8 · **Depends on:** P00

**Goal:** an empty but correctly wired pnpm + Turborepo monorepo with shared TS and lint config.

**Do exactly this:**
1. Root `package.json`:
   - `"name": "herbproof"`, `"private": true`, `"packageManager": "pnpm@<installed version>"`, `"engines": { "node": ">=24" }`;
   - scripts: `dev`, `build`, `lint`, `typecheck`, `test`, `format` → `turbo run <task>` (`format` → `prettier --write .`).
2. `pnpm-workspace.yaml` with `apps/*` and `packages/*`.
3. `turbo.json` tasks:
   - `build` (dependsOn `^build`, outputs `dist/**`, `.next/**` excluding `.next/cache/**`);
   - `dev` (cache false, persistent true);
   - `lint`;
   - `typecheck` (dependsOn `^build`);
   - `test` (dependsOn `^build`).
4. `packages/tsconfig/`:
   - `base.json`: strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` false, `moduleResolution: "Bundler"`, `target: "ES2023"`, `verbatimModuleSyntax: true`;
   - `node.json`: extends base, `module: "NodeNext"`, `moduleResolution: "NodeNext"`;
   - `next.json`: extends base, `jsx: "preserve"`, `lib: ["dom", "dom.iterable", "es2023"]`, `plugins: [{ "name": "next" }]`.
5. `packages/eslint-config/`: flat config exporting `base` (typescript-eslint strict-type-checked, import order) and `next` (`base` + `@next/eslint-plugin-next` + `react-hooks`). Leave a TODO marker `// P50 adds no-hex-colors rule` in `next`.
6. `packages/shared/`: ESM package (`"type": "module"`), `src/index.ts`, `src/units.ts` with:
   - `kgToGrams(kg: string | number): bigint`: parse a decimal string with at most 3 fraction digits without floating-point; reject negatives and more than 3 decimals by throwing `RangeError`;
   - `gramsToKgString(g: bigint): string`: always 3 decimals, e.g. `120000n → "120.000"`;
   - `quintalToGrams(q)` (1 quintal = 100 kg).
   Add `src/units.test.ts` (Vitest) with at least 12 cases, including `"0.001"`, `"120"`, `"120.5"`, `"1e3"` (reject), `"-1"` (reject) and `"1.2345"` (reject).
7. Prettier config (`printWidth 100`, `singleQuote true`, `trailingComma all`), `.prettierignore`, `.editorconfig` (LF, 2 spaces), `.gitattributes` (`* text=auto eol=lf`, because the user is on Windows).
8. `lefthook.yml`: pre-commit runs `pnpm lint-staged` (eslint --fix + prettier on staged files); pre-push runs `pnpm typecheck`.
9. Install: `pnpm add -D -w turbo typescript prettier lefthook lint-staged vitest`; then `pnpm lefthook install`.

**Files:** as listed. The `.gitignore` already ships with the setup kit (keep it).
**Acceptance:** `pnpm install` succeeds; `pnpm --filter @herbproof/shared test` passes; `pnpm typecheck` passes.
**Do not:** create `apps/*` yet.
**Commit:** `chore: pnpm + turbo monorepo, shared tsconfig/eslint, units [SDD §7, §8]`

---

### P02 · API skeleton (Express 5, ESM)
**When:** Day 1 · **SDD:** §6, §7, §17, §19, §21 · **Depends on:** P01

**Do exactly this:**
1. Keep the existing `apps/api/CLAUDE.md`. `apps/api/package.json`:
   - `"name": "@herbproof/api"`, `"type": "module"`;
   - scripts: `dev` (`tsx watch src/main.ts`), `build` (`tsc -p tsconfig.build.json`), `start` (`node dist/main.js`), `test` (`vitest run`), `typecheck`, `lint`.
2. Dependencies (latest stable; record the versions): `express@5`, `helmet`, `pino`, `pino-http`, `zod@4`, `express-rate-limit`, `cors` (dev only, unused in prod), `uuid` (v7). Dev: `tsx`, `@types/express`, `supertest`, `@types/supertest`, `vitest`.
3. `src/config/env.ts`: a zod schema for every API variable in SDD §21. Parse `process.env` once and export a frozen `env`. On failure, print a table of missing or invalid keys and `process.exit(1)`.
4. `src/core/logger.ts`: pino with `level: env.LOG_LEVEL`, redact `req.headers.cookie`, `req.headers.authorization`, `*.password`.
5. `src/core/errors/`:
   - `codes.ts`: the E_* union from SDD §12.3 plus an HTTP status map;
   - `AppError.ts`: `class AppError extends Error { code; status; details?; field? }`;
   - `errorHandler.ts`: maps AppError → `{ ok:false, error:{ code, message, details?, field? } }`, ZodError → `E_VALIDATION` 400 with `details` = flattened issues, anything else → 500 `E_INTERNAL` (log it with requestId; no stack to the client).
6. `src/app.ts`, in exactly this middleware order (comment each line with the reason):
   1. `app.set('trust proxy', 1)`;
   2. pino-http with a `genReqId` returning uuidv7, echoed as `X-Request-Id`;
   3. helmet (CSP finalised in P95; set `crossOriginEmbedderPolicy: false` for now);
   4. **placeholder comment `// P11: Better Auth handler mounts HERE, before express.json()`**;
   5. `express.json({ limit: '1mb' })`;
   6. a global rate limit of 300/min/IP;
   7. routes: `health.ts` (`GET /api/health` → `{ ok:true, uptime }`; `GET /api/ready` → DB ping, added in P03);
   8. a 404 handler → `E_NOT_FOUND`;
   9. the error handler.
7. `src/main.ts`: import env, build the app, `listen(env.PORT)`, and handle SIGTERM gracefully (close the server, then the DB in P03).
8. `test/health.test.ts`: Supertest that `/api/health` returns 200 and `X-Request-Id`.
9. `tsconfig.json` extends `@herbproof/tsconfig/node.json`; `tsconfig.build.json` excludes tests.

**Acceptance:** `pnpm --filter @herbproof/api dev` → `curl localhost:4000/api/health` returns `{"ok":true,…}`; tests pass.
**Do not:** add business routes; use CommonJS.
**Commit:** `feat(api): express 5 ESM skeleton, env, logging, errors, health [SDD §7, §17, §19]`

---

### P03 · Database: Postgres, Prisma 7, driver adapter
**When:** Day 1 · **SDD:** §7, §9.1, §21, ADR-0006 · **Depends on:** P02

**Do exactly this:**
1. `infra/docker-compose.yml`: service `db` running `postgres:16-alpine`, port `5432`, user/password/db `herbproof`/`herbproof`/`herbproof`, a named volume, and a healthcheck `pg_isready`. A second service `db-test` on port 5433 uses tmpfs storage.
2. If Docker isn't available on the user's machine, use a Neon `dev` branch instead. Write the choice in `docs/progress.md`.
3. Before installing, check Prisma's current Prisma 7 + Postgres + `@prisma/adapter-pg` guide and Neon's Prisma guide (context7 or the official docs). Then install `prisma` (dev), `@prisma/client`, `@prisma/adapter-pg`, `pg`.
4. `apps/api/prisma.config.ts`: schema path `prisma/schema.prisma`, migrations path `prisma/migrations`, datasource URL from `DATABASE_URL`, seed command `tsx prisma/seed/index.ts`. **Do not** put `url` or `directUrl` in `schema.prisma` if Prisma 7 rejects them; follow the guide.
5. `schema.prisma`: generator with the `typedSql` preview feature, if it is still gated, so TypedSQL works later. Add only the `code_counter` model now (prefix, year, value; composite PK).
6. `src/db/prisma.ts`: a singleton `PrismaClient` built with `new PrismaPg({ connectionString: env.DATABASE_URL, max: 5 })`; export `prisma`; disconnect on SIGTERM.
7. `src/db/tx.ts`: `withTx(fn, { isolationLevel = 'ReadCommitted', retries = 3 })`. It retries on Postgres `40001` and `40P01` with jittered backoff (50–200 ms).
8. Make `/api/ready` run `SELECT 1` and return 503 on failure.
9. Run the first migration: `pnpm --filter @herbproof/api exec prisma migrate dev --name init`.
10. `test/setup.ts`: point to `DATABASE_URL_TEST` (port 5433), run `prisma migrate reset --force --skip-seed` once per run (globalSetup), and truncate all tables except `_prisma_migrations` between test files.

**Acceptance:** `docker compose -f infra/docker-compose.yml up -d`, migrate, `/api/ready` → 200; tests run against port 5433.
**Commit:** `feat(db): postgres, prisma 7 config + pg adapter, tx helper [SDD §7, §9.1]`

---

### P04 · Web skeleton (Next.js App Router)
**When:** Day 1 · **SDD:** §6.2, §16.1, §16.5 · **Depends on:** P01

**Do exactly this:**
1. `apps/web/CLAUDE.md` already exists (from the setup kit). Move it to `apps/web.CLAUDE.md.tmp`, then run `pnpm create next-app apps/web` with TypeScript, the App Router, `src/`, Tailwind and ESLint, and **no** Turbopack-only flags if that breaks the build. Move the CLAUDE.md back. Rename the package `@herbproof/web`.
2. `next.config.ts`: `rewrites()` maps `/api/:path*` → `${process.env.API_ORIGIN}/api/:path*`; set `typedRoutes: true` if stable; `images.formats: ['image/avif','image/webp']`.
3. Install `next-intl` and set up locales `en`, `hi`, `mr`:
   - default `en`, prefix `as-needed`, locale stored in the `NEXT_LOCALE` cookie;
   - `src/lib/i18n/{config.ts,request.ts}`;
   - `messages/{en,hi,mr}.json` with a single key `app.name`.
4. Install `@tanstack/react-query` and set up `src/app/providers.tsx` (QueryClient with `staleTime` 30 s, `retry` 1, no refetch on window focus in dev).
5. Temporary `src/app/page.tsx`: the text "HerbProof — scaffold" plus a fetch of `/api/health` that shows the JSON. The landing page replaces this in P86.
6. `tsconfig.json` extends `@herbproof/tsconfig/next.json`; ESLint uses `@herbproof/eslint-config/next`.

**Acceptance:** `pnpm dev` runs both apps; `http://localhost:3000` shows the health JSON through the rewrite (same-origin).
**Commit:** `feat(web): next app router skeleton, rewrites, i18n, query client [SDD §6.2, §16]`

---

### P05 · CI and deploy descriptors
**When:** Day 1 · **SDD:** §22 · **Depends on:** P02–P04

**Do exactly this:**
1. `.github/workflows/ci.yml` on push and pull_request:
   1. checkout;
   2. pnpm/action-setup;
   3. setup-node (version from `.nvmrc` = 24, pnpm cache);
   4. `pnpm install --frozen-lockfile`;
   5. `pnpm lint`;
   6. `pnpm typecheck`;
   7. Postgres 16 service (health-checked) → `prisma migrate deploy` → `pnpm test`;
   8. `pnpm build`;
   9. `pnpm audit --prod --audit-level high`.
   The Playwright job is added in P97.
2. `.github/workflows/evals.yml`: `workflow_dispatch` only, a placeholder step `echo "evals added in P82"`.
3. `infra/render.yaml`: one web service `herbproof-api`:
   - runtime node, plan free, rootDir `.`;
   - buildCommand `corepack enable && pnpm install --frozen-lockfile && pnpm --filter @herbproof/api exec prisma migrate deploy && pnpm --filter @herbproof/api build`;
   - startCommand `node apps/api/dist/main.js`, healthCheckPath `/api/health`;
   - env vars as `sync: false` for every secret in SDD §21.
4. `docs/deploy.md`: the Vercel project settings (root `apps/web`, install `pnpm install`, build `pnpm --filter @herbproof/web build`, env `API_ORIGIN`). Note there is **no keep-alive pinger** (SDD §7).
5. Create `.nvmrc` containing `24`.

**Acceptance:** push to a branch → CI green (lint, typecheck, tests, build).
**Commit:** `ci: github actions pipeline, render blueprint, deploy notes [SDD §22]`
