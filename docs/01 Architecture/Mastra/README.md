# 01 · Architecture · Mastra capabilities (verified)

Source-verified findings on the installed **`@mastra/core` v1.50.1** (embedded docs + type defs). **Descriptive, not prescriptive** — verified facts + options + tradeoffs; **path-choices are deferred** (we pick together, not here). Every doc cites files; **beta/experimental** flagged.

## Path-choices these docs inform (all UNDECIDED)
- **Loop primitive** — workflow (`.dountil` + code gate) vs agent loop (`maxSteps`/`stopWhen`). → `loop-and-steering.md`
- **Deterministic steps** — which mechanism guarantees a must-run op (aggregate, gates). → `code-gating.md`
- **Escalation** — workflow `.branch`→nested vs supervisor-driven. → `orchestration.md`
- **Durability / run-state** — what Mastra persists vs what an own store would cover. → `durability-and-run-state.md`
- **UI / session layer** — AgentController vs own emit over an API. → `agent-controller.md`
- **Gathered-content access** — read files vs workspace search (BM25/vector/hybrid; RAG over the *fetched* corpus). → `workspace.md`
- **Agent knowledge packaging** — inline instructions vs modular skills. → `skills.md`

## Verified facts that constrain any path
- `onIterationComplete` is **observation-only on durable agents** (its return can't steer the durable agent-loop mid-iteration).
- **Tools + structured output** may not combine on some models (provider limit) — workarounds: `jsonPromptInjection`, a separate structuring `model`, or split via `prepareStep`/a workflow step.
- A **workflow step** is the only mechanism that runs **guaranteed + model-independent**; `beforeToolCall` fires only if the model calls a tool.
- Mastra **deletes run snapshots on terminal state** — only *suspended* runs survive in storage; durable runs need a **persistent storage provider** (LibSQL file/turso, Postgres).
- `.network()` is **deprecated** (→ supervisor agents).
- **Beta surface:** durable agents (1.45.0), signals (1.39.0), AgentController (breaks in *minor* versions). **Stable:** workflows, `createStep`, processors, `onIterationComplete`/`stopWhen`/`maxSteps`.

## Docs
`loop-and-steering.md` · `durability-and-run-state.md` · `code-gating.md` · `orchestration.md` · `agent-controller.md` · `workspace.md` · `skills.md` · `structured-output.md` · `guardrails.md` · `control-flow.md` · `processors.md` · `logging.md` · `memory.md` · `storage.md` · `pubsub.md` · `observability.md` · `tracing.md` · `model-router.md` · `server.md` · `scorers.md` · `tools.md` · `mcp.md`

## Reference implementations
- `template-deep-search.md` — Mastra's deep-research template vs our design (validates code-owns-flow / `dountil`+cap / structured output; differs on local-first search, code quotas, tier delegation, D9 records, durability, autonomous vs HITL).
- `template-browser-agent.md` — Mastra's browser-automation agent: a different job (interactive browsing vs our fetch+read); useful as an interaction-gated fallback + `BROWSER_CDP_URL` ≈ our FlareSolverr remote-browser topology.
