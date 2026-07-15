# 06 · Stack Decisions (staging/reference)

> Decision *rationale* (the `08 Decisions` section holds the index). Status-tagged.

## Framework — engine = **Mastra** (decided, `ACCEPTED-BET`); how *thin* we ride it is H1-dependent
- Receipts: Mastra *core* primitives worked (`onIterationComplete` hard-stop, `beforeToolCall` hooks). The *friction* was the platform — Studio, agent persistence/versioning, build opacity, storage abstractions.
- Options: (a) thin hand-rolled loop; (b) Mastra as a library only; (c) **our own domain framework over a pluggable engine** (Mastra/LangChain behind an adapter) — parked idea, see below.
- **Decided:** Mastra as first adapter (`08 Decisions` D4). Receipt-vs-receipt vs LangGraph.js v1.4.7: all four capabilities present on both in JS — **one Mastra caveat:** `onIterationComplete` steering is observation-only on durable agents (→ D4's kill-criterion).
- **Honest basis:** run-receipts (2 hooks) + we own the skill + known-quantity — **not** a trace-export edge (native Langfuse export is a convenience our adapter moots; we own the trace-sink port).
- **Still H1-dependent:** how thin we ride Mastra; the own-framework layer stays parked.
- **H6 probe = LangGraph.** Real trace item to verify: sub-agent trace-*context* nesting — both engines propagate context (Mastra typed spans; LangGraph `checkpoint_ns`/`Command.PARENT`), so the Langfuse nested-trace gotcha is likely handler-wiring, not an engine limit. Do NOT bank "no native export" as a strike.

### Parked idea — "our own framework over a pluggable engine" (`IDEA` — revisit at the framework decision)
Our API = our domain vocabulary (`Tier`, `escalate`, `gate`, `traceContract`, `sub_agent_dispatch`); inputs/responses are **our** structures, and the engine (Mastra/LangChain) sits behind an adapter that translates *inside* the function.
- **Guardrails if pursued:** a narrow *domain* layer, not a general engine wrapper (#9's two-layers-of-indirection trap); build on **one** engine first and extract the seam from real use; don't freeze the API before the H1 spike.
- **Real portability risk is the engine's HOOK/steering surface — not I/O shape, not trace granularity.** Our layer emits the domain trace events (the aggregate code-gate and the fetch tool port are *ours* — engine-independent given a hook to hang them on). What the engine must expose: (1) tool-call + iteration hooks so our adapter can emit/enforce at all, (2) sub-agent context propagation for nested traces, (3) mid-run interruption for escalation, (4) loop-liveness for "did anything hang." Paper-test *those*, not "can it emit our events."
- **Open (would be H6 if promoted):** the seam is engine-agnostic — *unproven* until a 2nd adapter (rule-of-three). Kill-criterion: a genuine engine *capability* our adapter can't provide (hooks / interrupt / sub-agent context) — NOT native-export conveniences the adapter moots. Probe done (LangGraph.js v1.4.7): hooks / interrupt / subgraph-context all present in JS; the one thing left to verify is whether the Langfuse nested-trace gotcha is an engine limit or handler wiring.

## Observability — Langfuse — `ACCEPTED-BET` (trace-sink port, **dev-only**)
- Replaces v1's manual log-archaeology (principle #5). **Dev-only — end users never see it; NOT a product dependency.** First trace-sink behind our port (swap-freedom stays; not a coupling). `@mastra/langfuse` first-class emit; `@langfuse/client` v5.9.1 read.
- **Load-bearing:** the substrate the validation harness (#7) reads to assert invariants.
- **Read path CONFIRMED (self-hosted):** Public REST API + typed SDK — traces/observations(v1)/sessions/scores, filter by id/session/tags/metadata/time; server-side Basic Auth, project-scoped keys (never in a browser). **Gotcha:** Observations/Metrics API **v2 are Cloud-only** → build on v1 (+ v3 scores on server v4+).
- **Kill-criterion (narrowed):** self-host ops burden (clickhouse) too heavy for dev → revisit (LangSmith/Braintrust/own store). **Guard:** reads via the port, not Langfuse's API directly. **Invariant: run-state store (ours) ≠ trace-sink (Langfuse).**

## UI — two surfaces (Studio dropped, `PROVEN` D1)
- **Product UI (D3)** — user-facing: trigger, live domain progress (tier/escalation/coverage), report(s), history. Reads the **shared run-state store (D9)** live tail + `output/`; **no Langfuse**.
- **Dev dashboard (D8)** — internal: list all runs, results, **compare** (over D9's persisted domain metadata — a build) + `output/` reports; then **dig in via Langfuse** (deep-link + optional `@langfuse/client` read). Compare overlaps the eval harness — align.
- Both render the honest-negative outcome (#8). Dev page MAY read Langfuse (dev↔dev); product UI must not.
- **Stack (D11):** **HTMX** (server round-trips + SSE) + **Alpine.js** (client-only UI state), server-rendered, **no build step**, hosted on **Mastra's Hono server** via `registerApiRoute` (HTML pages + run-state API + SSE). Store stays ours (D9); handlers portable off Mastra (H6).

## Providers / model class per tier — `ACCEPTED-BET` (rests on H1)
- Cheap for Tier 1, capable for Tier 3. **Kill-criterion:** if a capable model *also* fails to orchestrate, the model-class-by-tier premise collapses.

## Carry over — v1 retrieval/extraction layer — `PROVEN`
- fetch / CF-solve / #46 extraction / search / aggregate are framework-agnostic and proven; port as-is.

## Infrastructure — containers — split product vs dev
Runtime deps are **containers, not just code** (compose committed; config/secrets under `dataHome`). **Split by audience (D2 is dev-only):**
- **Product runtime** (ships with the product): **SearXNG** (`docker/searxng/`, :8888, search) + **FlareSolverr** (`docker/flaresolverr/`, :8191, CF-solve #44). Both `PROVEN` — carry over (D6).
- **Dev-only** (never in a user deployment): **Langfuse** (postgres + **clickhouse** — the heavy one; D2's ops-burden). Separate dev-compose.
- **Preserve the ops lessons, not just compose:** (1) config/secrets under `dataHome`, never the repo; (2) **readiness probes that catch *silent* failures** (SearXNG JSON-403 + rate-limiter throttle; FlareSolverr Chromium-not-ready-at-port-open) — infra-level #7/#8; (3) persistent `up`/`down`.
- **Open:** two composes — **product `infra up/down` (the 2)** vs **dev adds Langfuse** — never one bundling a dev tool into the product runtime.

## Logging — two loggers, distinct scopes (D10)
Four observability channels held together by one key (**`runId`**) — the discipline that prevents v1's scatter (v1 hurt from *uncorrelated* logs, not from logs):
- **Mastra PinoLogger** (`@mastra/loggers`) — **framework** ops only, **kept clean (not clogged with our debug data)**; `runId`/`traceId` via `mixin`; queryable via `listLogsByRunId`. Dev + prod. Transports: console / file / custom.
- **LogTape** (logtape.org) — **our** flows + custom errors + debug → **`.jsonl`** file sink (under `dataHome`, `runId`-keyed); **dev-only**; a separate stream from Pino; greppable / replayable, can feed D8.
- **Langfuse** — spans/traces (dev; D2). **D9** — domain run-state (product source of truth).
- **Guard:** distinct scopes, no duplication — LogTape ≠ D9 state ≠ Langfuse spans ≠ Pino framework. Correlate by `runId`.
- **Open:** LogTape is dev-only → prod custom-error path = Pino + D9 outcome + #8 honest-negative (confirm).
