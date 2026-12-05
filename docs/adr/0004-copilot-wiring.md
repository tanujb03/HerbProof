# ADR-0004: Copilot wiring (spike result)

- **Status:** Accepted
- **Date:** 2026-12-05
- **SDD refs:** §15.2, §15.4, §15.6, §6.2, R10, R11, R14

## Context
The Copilot must run every action through the command registry with the user's permissions (R10), never execute RESERVED commands (R11), and confirm every WRITE with a server-held HMAC token the model never sees (R14). §15.4 describes that as a graph that pauses at a confirm step and resumes from a client action. P14 had to prove the risky wiring before building the real agent:
1. the CopilotKit runtime inside our Express app;
2. streaming (SSE) through the same-origin Next/Vercel rewrite;
3. a pause/resume (`interrupt()`) that survives between HTTP requests.

Constraints: free tier only, deadline 31 Dec for the text Copilot, recruiter audience (the agent design is a showcase).

## Spike (5 Dec 2026, `apps/api/src/copilot/spike/`)
- **Runtime:** `@copilotkit/runtime@1.91.0` v2, fetch-native `createCopilotRuntimeHandler({ runtime, basePath: '/api/copilotkit' })`, bridged into Express 5 by converting the Node request to a Fetch `Request` (`Readable.toWeb`, `duplex: 'half'`) and piping `Response.body` back with `Readable.fromWeb`. Mounted **before `express.json()`** (raw body), behind a Better Auth session check (401 without a session). Body cap 256 KB.
- **Option B (built-in agent):** `BuiltInAgent({ model: 'google/gemini-3.5-flash', tools: [defineTool(me_summary)] })` (the spike's first model). Worked first time: tool call → registry query `me` → streamed answer. v2 also supports *interrupt tools* (pause the run for human input).
- **Option A (LangGraph JS, in-process):** a 3-node `StateGraph` (reason → execute → report) with one `interrupt()` in `execute`, `PostgresSaver` checkpoints in schema `langgraph`, wrapped as an AG-UI `AbstractAgent` (~120 lines) that maps graph streaming to AG-UI events and reports a pause as `RUN_FINISHED { outcome: { type: 'interrupt' } }`; resume arrives as `RunAgentInput.resume[]` → `new Command({ resume })`. Run 1 stops at the interrupt; run 2 (a separate HTTP request) resumes from the Postgres checkpoint and answers correctly.
- **Streaming through the rewrite:** buffered at first. `next start` gzips proxied responses, which held the whole SSE stream until the end. Fixed by sending `Cache-Control: no-cache, no-transform` (+ `X-Accel-Buffering: no`) from the API; verified event-by-event timing direct vs through the rewrite (both progressive). No CORS fallback needed (ADR-0007).
- **Friction found:** CopilotKit ships zod 3 internally; two copies of `@ag-ui/client` caused type conflicts. pnpm overrides put the runtime on zod 4 (one `@ag-ui/client`); the web's React package must stay on zod 3. One zod-3 advisory is ignored by owner decision with a 256 KB body cap (see `pnpm-workspace.yaml`).

**Model update (5 Dec 2026, owner):** the AI Studio free tier for this project offers only `gemini-3.5-flash-lite` (RPD 500), so both agents now use it with thinking level `low` (never `minimal`, which Google warns can end multi-step tool use early), configured once in `model.ts`. Re-verified: tool call + streamed answer on the deployed stack in 3.7 s. Global daily cap 400 (ADR-0006).

## Decision
**Option A: LangGraph JS in-process, exposed to CopilotKit through our own AG-UI agent adapter.** The graph's `interrupt()` + Postgres checkpointer is exactly the shape §15.4/§15.6 need: the confirm step pauses server-side, the HMAC token is minted by `POST /api/copilot/confirm/:stepId` and stored on the step row, and the resumed `execute` node reads it from the row, so it never enters model input or client-visible state. Plan/step state and resumability come from the checkpointer instead of hand-rolled tables, and the explicit graph is the showcase the README leads with. The adapter is small, ours, and tested by the spike; the CopilotKit runtime still serves the UI protocol, so the web uses CopilotKit's React provider and (later) our own visible-agent bar.

## Alternatives considered
| Option | Pros | Cons | Why not |
|---|---|---|---|
| B: CopilotKit `BuiltInAgent` + interrupt tools | Zero adapter code; worked first try; native AG-UI interrupt | Orchestration is a black box; no checkpointer, so multi-step plans/resume and task state are hand-rolled; harder to guarantee the token never reaches the model path | Kept as fallback |
| `@ag-ui/langgraph` `LangGraphAgent` | Official adapter | Targets a separately hosted LangGraph server (`deploymentUrl`), i.e. a second service on the free tier | Extra service, cold starts |
| Hand-built chat (no CopilotKit) | No dependency friction | Rebuild streaming, AG-UI events, chat UI | Not needed; spike works |

## Consequences
- We own the AG-UI adapter (`LangGraphSpikeAgent` → the real agent in P74–P76); it needs unit tests for event mapping and interrupt/resume.
- LangGraph adds `@langchain/*` deps and a `langgraph` schema in the same Neon DB (counts toward the 1 GB storage).
- The SSE fix (`no-transform`) must stay on every streaming response; the Vercel proxied-request timeout (120 s) bounds a Copilot turn (the SDD's 60 s turn limit fits).

**Fallback trigger (switch to B):** if by 29 Dec any of these holds: (1) the adapter can't stream the visible-agent UI steps (§15.12) without dropping or reordering events; (2) interrupt/resume through the deployed Vercel→Render path fails more than once in 20 tries; (3) a CopilotKit/AG-UI upgrade breaks the adapter and can't be fixed in a day. Behaviour, tools and safety rules (R10, R11, R14) are identical under B (§15.2); only orchestration changes.

## Verification
- Spike code: `apps/api/src/copilot/spike/` (commit 9fdefa6, 5 Dec 2026).
- Local checks (5 Dec 2026): Option B tool call + streamed answer; Option A interrupt → resume across two requests; checkpoints present in `langgraph.checkpoints`; SSE timing direct vs through `next start` (buffered → fixed with `no-transform`); browser on the production build: signed-in user asks in `CopilotSidebar` and gets a `me_summary`-based answer.
- Deployed check: see `docs/progress.md` (P14 entry) for the Vercel URL test.
- Docs read: CopilotKit runtime server adapter (fetch handler, single/multi-route), BuiltInAgent `defineTool`/interrupt tools, `@copilotkit/react-core/v2` provider + sidebar; LangGraph JS `StateGraph`, `interrupt`, `Command`, `PostgresSaver({ schema })`; AG-UI `RunAgentInput.resume`, `RUN_FINISHED` interrupt outcome.
