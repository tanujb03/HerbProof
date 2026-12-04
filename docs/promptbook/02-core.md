<!-- GENERATED from docs/promptbook/src/02-core.md by tools/build-promptbook.py. Do not edit. -->
# Chapter 02 · Core platform (Days 2–3, 11–12 Dec)

### P10 · Full data model (schema + migrations + DB guards)
**When:** Day 2 morning · **SDD:** §9 (all tables), §10, R3, R7 · **Depends on:** P03

**Do exactly this:**
1. Translate **every** table in SDD §9.2 into `schema.prisma`, using the exact column names from the SDD:
   - `@map` for snake_case columns; models in PascalCase; `@@map` to the snake_case table names.
   - Enums: `OrgKind`, `Role` (`ORG_ADMIN`, `COLLECTOR`, `PROCESSOR`, `LAB_TECH`, `LAB_SIGNATORY`, `QA_MANAGER`), `LotStatus`, `OriginType`, `Form`, `PlantPart`, `OperationType`, `ProcessStep`, `LossCategory`, `TransferStatus`, `SampleStatus`, `TestOrderStatus`, `ResultSetStatus`, `QaReviewStatus`, `DispositionKind`, `SpecVersionStatus`, `LimitType`, `Requirement`, `FlagStatus`, `Via` (`UI`, `COPILOT`, `SYSTEM`), `CopilotTaskStatus`, `CopilotStepStatus`, `EvidenceLink`, `SiteType`, `PublicPrecision`.
   - Quantities are `BigInt` (`*_g`). Ids are `String @db.Uuid`, generated in the app (uuidv7), never `@default(uuid())`.
2. Add the indexes from §9.2. Add `@@unique` constraints for: membership(org,user), partner_link(a,b), material(botanical_name, plant_part), spec_version(spec, version), spec_parameter(version, code), result_set(order, version), result(set, parameter), passport.lot_id, passport.slug, code_counter(prefix, year).
3. `prisma migrate dev --create-only --name domain`. Then **edit `migration.sql`** to add:
   - `CHECK (qty_g >= 0)` on every `*_g` column;
   - `CHECK (org_a_id < org_b_id)` on partner_link;
   - a partial unique index for one APPROVED spec_version per spec: `CREATE UNIQUE INDEX spec_one_approved ON spec_version(spec_id) WHERE status='APPROVED';`;
   - a partial index `investigation_flag(lot_id) WHERE status='OPEN'`;
   - an `audit_event` append-only trigger: `BEFORE UPDATE OR DELETE ... RAISE EXCEPTION 'audit_event is append-only'`;
   - a `result_set` trigger that rejects any UPDATE where `OLD.status = 'SIGNED'`, except the single transition SIGNED → SUPERSEDED (R3).
4. Apply with `prisma migrate dev`. Generate the client.
5. `packages/shared/src/enums.ts`: mirror every enum as `as const` objects + union types (no Prisma import in shared).
6. `test/db-guards.test.ts`:
   - update an audit_event → throws;
   - update a SIGNED result_set's `value` → throws;
   - SIGNED → SUPERSEDED → allowed;
   - two APPROVED versions of one spec → unique violation;
   - negative qty → check violation.

**Acceptance:** migration applies to a clean DB; guard tests pass.
**Do not:** add business logic; use floats for quantities.
**Commit:** `feat(db): domain schema, checks and append-only/immutability triggers [SDD §9, R3, R7]`

---

### P11 · Auth (Better Auth on Express 5)
**When:** Day 2 · **SDD:** §7 (Auth row), §17 · **Depends on:** P10

**Do exactly this:**
1. Read the current Better Auth docs: the Express integration, Prisma adapter and email+password pages.
2. `src/auth/betterAuth.ts`: `betterAuth({ database: prismaAdapter(prisma, { provider: 'postgresql' }), emailAndPassword: { enabled: true, minPasswordLength: 12 }, session: { cookieCache: { enabled: true, maxAge: 300 } }, trustedOrigins: [env.APP_ORIGIN], advanced: { defaultCookieAttributes: { sameSite: 'lax', secure: env.NODE_ENV === 'production', httpOnly: true } } })`. Add the additional user fields `locale` (`en|hi|mr`, default `en`) and `voiceEnabled` (bool, default true) via `user.additionalFields`. Run the Better Auth schema generation and merge its models into `schema.prisma`, then migrate.
3. Password reset: `sendResetPassword` logs the URL to the server log **and** creates an in-app notification for the user (no paid email; SDD §17). The web `/forgot` page always shows the neutral message.
4. Mount in `app.ts` **exactly** where the P02 placeholder is: `app.all('/api/auth/*splat', toNodeHandler(auth));`. It must come **before** `express.json()`.
5. `src/auth/session.ts`: middleware that calls `auth.api.getSession({ headers: fromNodeHeaders(req.headers) })` and sets `req.ctx = { requestId, user|null }`.
6. An origin check middleware for mutating methods: `Origin` must equal `env.APP_ORIGIN`, else 403 `E_FORBIDDEN` (SDD §17 CSRF).
7. A login rate limit of 5/min/IP on `/api/auth/sign-in/*`.
8. Tests: sign up → sign in → get session via the cookie; wrong password → 401; 6th attempt in a minute → 429.

**Acceptance:** tests green; manual curl sign-up/sign-in works through the Next rewrite (`localhost:3000/api/auth/...`).
**Commit:** `feat(auth): better auth email+password mounted before json parser [SDD §7, §17]`

---

### P12 · Command registry core (the spine)
**When:** Day 2 · **SDD:** §6.3, §6.4, §12.1–§12.3, R7, R8, R10, R11, R14 · **Depends on:** P11

**Goal:** one definition per command generates the HTTP route, the authorisation, the idempotency handling, the audit entry and (later) the Copilot tool.

**Do exactly this:**
1. `src/core/command/types.ts`:
   ```ts
   export type Tier = 'READ' | 'DRAFT' | 'WRITE' | 'RESERVED';
   export type Via = 'UI' | 'COPILOT' | 'SYSTEM';
   export interface Ctx { requestId: string; user: { id: string; name: string; locale: 'en'|'hi'|'mr' }; orgId: string; roles: Role[]; isSandbox: boolean; via: Via; copilot?: { taskId: string; stepId: string; confirmToken?: string } }
   export interface Preview { title: string; lines: { label: string; value: string }[]; effects: string[] }
   export interface CommandDef<I, O> { name: string; tier: Exclude<Tier,'READ'>; roles: Role[] | 'ANY_MEMBER'; input: ZodType<I>; output: ZodType<O>; describe: Record<'en'|'hi'|'mr', string>; criticalFields?: (keyof I & string)[]; policy?: (ctx, input, tx) => Promise<void>; preview?: (ctx, input, tx) => Promise<Preview>; handler: (ctx, input, tx) => Promise<O>; audit: (input, output) => { entityType: string; entityId: string; before?: unknown; after?: unknown }[]; copilot?: { expose: boolean } }
   export interface QueryDef<I, O> { name; roles; input; output; describe; handler: (ctx, input, db) => Promise<O>; copilot?: { expose: boolean } }
   ```
2. `defineCommand` / `defineQuery`: identity functions that also register into `registry.ts`. Duplicate names throw at boot.
3. `runner.ts` → `runCommand(name, rawInput, ctx, { idempotencyKey })`. Do these steps in order, each one unit-tested:
   1. look up the definition (unknown → `E_NOT_FOUND`);
   2. zod-parse the input → `E_VALIDATION`;
   3. check roles (`ctx.roles` ∩ `def.roles`, or ANY_MEMBER) → `E_FORBIDDEN`;
   4. check the tier: RESERVED with `via=COPILOT` → `E_RESERVED_HUMAN_ONLY` (R11); WRITE with `via=COPILOT` → `confirmation.verify(ctx, def, input)`, missing → `E_CONFIRMATION_REQUIRED`, invalid → `E_CONFIRMATION_INVALID` (R14; P75 implements `verify`, leave a stub that throws for COPILOT);
   5. idempotency for WRITE/RESERVED (and DRAFT if a key is given), via `idempotency.ts`: look up `(userId, key)` → same `request_hash` returns the stored response, a different hash → `E_IDEMPOTENCY_MISMATCH` (R8);
   6. open `withTx` (Serializable for operations/QA; ReadCommitted otherwise, via a `def.isolation` option);
   7. run `policy`, then `handler`;
   8. write **one audit_event per entity** returned by `def.audit`, in the same transaction (R7), with `via`, `request_id` and `copilot_task_id`;
   9. store the idempotency response;
   10. commit;
   11. return `{ ok: true, data, receipt: { command, auditIds, at } }`.
4. `http.ts`: generates `POST /api/cmd/:name` and `GET|POST /api/q/:name` from the registry.
   - Requires a session (401), the `X-Org-Id` header and an ACTIVE membership via `orgContext.ts` (403); builds `ctx` with `via='UI'`.
   - Requires `Idempotency-Key` (uuid) for WRITE/RESERVED, else 400.
   - Rate limit: commands 60/min/user.
5. `audit/auditLog.ts`, `idempotency/idempotency.ts` (with a sweep of rows older than 7 days on boot and in a daily request-triggered job), `codes/codeGenerator.ts` (`nextCode(tx, prefix)` with `SELECT … FOR UPDATE` on `code_counter` → `LOT-2026-000123`; 6-digit zero pad, year from `now()` in Asia/Kolkata).
6. `authz/roles.ts` (role sets per command family), `authz/policies.ts` (`assertHolder`, `assertUsable(lot)` per R6, `canSeeLot` per SDD §4.4; implemented in later prompts, stub signatures now).
7. Export a client-safe manifest: `packages/shared/src/commands/manifest.ts` is generated by a script `apps/api/scripts/emit-manifest.ts` (name, tier, roles, describe) and committed. The web reads it for button visibility.
8. Tests (`core/command/*.test.ts`): a fake command `test.echo` covering every runner branch (validation, forbidden, RESERVED via Copilot, WRITE via Copilot without a token, idempotent replay, mismatch, audit row count = entities returned, rollback on a handler throw leaves no audit row).

**Acceptance:** all runner tests green; `curl -X POST /api/cmd/test.echo` without a session → 401.
**Do not:** write any route by hand; skip the audit for any tier other than READ.
**Commit:** `feat(core): command/query registry, runner, http generation, idempotency, audit [SDD §12, R7, R8, R11]`

---

### P13 · Organisations, membership, invites, partners
**When:** Day 2 afternoon · **SDD:** §4, §12.4 (org/member/invite/partner rows), R12, R15 · **Depends on:** P12

**Do exactly this:**
1. Module `modules/org/` with commands:
   - `org.create`: any signed-in user; creator gets `ORG_ADMIN` + the roles implied by the kinds;
   - `org.update`;
   - `member.invite`: token = 32 random bytes base64url; store only its sha256; expires in 7 days; returns an invite URL `/invite/<token>`;
   - `member.updateRoles`, `member.suspend`;
   - `invite.accept`: checks the hash, expiry, email match when set, single use;
   - `partner.request`, `partner.respond`, `partner.revoke`: org ids ordered so a < b.
2. Queries: `me` (user + memberships), `org.members`, `partner.list`, `public.invite` (via `routes/public.ts`: `GET /api/public/invites/:token` → org name, kind, role, inviter, email, expiry, status).
3. `orgContext.ts`: resolve `X-Org-Id`; the membership must be ACTIVE. Sandbox users cannot act in non-sandbox orgs and vice versa.
4. `policies.canSeeLot(ctx, lot)`: holder or origin org, **or** an org with an ACTIVE partner link where the lot is in an incoming/outgoing transfer, **or** an org in an OPEN investigation on that lot (read-only). Document the rule as a code comment quoting SDD §4.4.
5. Tests: invite lifecycle (expired, reused, wrong email); partner request/accept/revoke; a non-member gets 403 for every org command.

**Commit:** `feat(org): orgs, memberships, invites, partner links [SDD §4, §12.4]`

---

### P14 · Copilot spike + first deploy (decision day)
**When:** Day 3 (12 Dec) · **SDD:** §6.2, §15.2, §26, ADR-0004, ADR-0006 · **Depends on:** P12, P13

**Goal:** prove the risky wiring early and decide Option A (LangGraph) or B (CopilotKit built-in agent). Throwaway code is fine, but keep it in `apps/api/src/copilot/spike/`.

**Do exactly this:**
1. Read the current CopilotKit v2 runtime docs (`createCopilotRuntimeHandler`, AG-UI, LangGraph JS integration) and the LangGraph JS docs (`StateGraph`, `interrupt`, `PostgresSaver` with a `schema` option).
2. Mount the runtime at `/api/copilotkit`. Bridge it into Express by converting the Node request to a Fetch `Request` and piping the `Response.body` with `Readable.fromWeb`. **Mount it before `express.json()`** if the handler needs the raw body.
3. One READ tool `me_summary` (returns the user's org names) from the registry, by hand for now.
4. Web: install `@copilotkit/react-core` and `@copilotkit/react-ui`, add `<CopilotKit runtimeUrl="/api/copilotkit">` and a bare `<CopilotSidebar>` on `/app` (temporary).
5. Test streaming **through the Vercel rewrite** in production mode (`next build && next start`) and on a Vercel preview. If SSE buffers, implement the fallback: a direct API origin + a strict CORS allowlist, and note it in ADR-0007.
6. Try Option A: a 3-node StateGraph (reason → execute → report) with one `interrupt()`. Resume from a client action. Checkpoints in Postgres schema `langgraph`.
7. Deploy: create the Neon project (`main` + `dev` branches), the Render service from `infra/render.yaml` and the Vercel project. Record the **verified** free-tier numbers (Render spin-down/minutes, Neon storage/compute, Gemini RPM/RPD for the chosen model, Vercel limits) in `docs/adr/0006-free-tier.md`, each with the date and source URL.
8. Write `docs/adr/0004-copilot-wiring.md` with the decision, the reasons and a fallback trigger ("if X breaks, switch to B").

**Acceptance:** a deployed URL where a signed-in user chats and gets `me_summary` streamed. ADR-0004 and ADR-0006 are filled in.
**Do not:** build the real agent yet; commit secrets.
**Commit:** `spike(copilot): runtime in express, langgraph interrupt, first deploy [SDD §15.2, ADR-0004, ADR-0006]`
