# Mastra · Orchestration & Escalation (verified, v1.50.1)

Verified facts + options; choices **deferred**.

## Escalation — no upward primitive; options to model it
Fact: Mastra has **no built-in "escalate upward"** — delegation is strictly *downward* (parent → subagent). Ways to model tier→tier escalation:
- **(A) Workflow `.branch()` → nested higher-tier workflow.** Detect the stall in a step, then `.branch([[stalled, higherTierWorkflow], [ok, finish]])` (a workflow is usable as a step). State crosses via workflow **state** (`stateSchema`/`setState` — shared store, persists across suspend/resume, propagates parent→nested) + typed step I/O (`.map()` to reshape; branch steps share I/O schema). *Workflow-layer → the durable steering caveat does not apply.*
- **(B) Supervisor-driven.** Higher tier = supervisor, lower tiers = subagents; detect stall via `isTaskComplete` scorers / `onDelegationComplete` (`bail`, `{feedback}`) / `onIterationComplete`.
- **(C) Handoff** (no primitive) — routing workflow + shared memory (matching `resourceId`/`threadId`).

## Tier-3 orchestration — supervisor agents (`.network()` DEPRECATED)
Fact: `.network()` is **deprecated**; the non-deprecated multi-agent path is **supervisor agents** (added 1.8.0).
- **Config:** subagents on the Agent `agents` property; each needs a `description`; Mastra lowers each into a delegation tool `agent-<key>`.
- **Decompose** = supervisor instructions + subagent descriptions. **Dispatch/fan-out** = concurrent delegation tool calls (`onDelegationComplete.bail()` stops siblings; long/parallel → background tasks via `stream({untilIdle:true})`). **Compose** = supervisor synthesizes from returned text; completeness gate via `isTaskComplete`/rubric scorer.
- **Cross-boundary data (asymmetric):** DOWN = `modifiedPrompt`/`modifiedInstructions`/`modifiedMaxSteps` + `messageFilter`-selected messages + resource-scoped memory (`{parentResourceId}-{agentName}`); UP = `result.text` + `usage` + thread/resource ids (nested tool results only with `includeSubAgentToolResultsInModelContext:true`).
- **Bounds:** `maxSteps` + per-delegation `modifiedMaxSteps` + `onDelegationStart` (reject on `ctx.iteration`) + `bail()` — **no numeric fan-out cap**. `MAX_FS_SUBAGENT_DEPTH=3` is file-discovery-only.
- **Council-style** (same problem, many views) → workflow `.parallel()` + synthesis step (not a supervisor job).
- **Memory isolation:** the subagent receives the supervisor's full context for the call, but only the delegation *prompt + response* are saved to the subagent's memory; **fresh thread per invocation**.
- **Cancellation:** an `abortSignal` on the supervisor forwards to in-flight subagents (cancel at next step).
- **Tool-approval propagation:** a subagent tool with `requireApproval`/`suspend()` surfaces the approval **up** to the supervisor (`tool-call-approval` chunk). *(remote-sourced — verify vs embedded)*
- **Task-completion scoring:** `createScorer` (`@mastra/core/evals`) validates completeness per iteration; failed-scorer feedback is injected into context so later iterations see what's missing. *(remote-sourced — verify vs embedded; overlaps the pending Scorers/evals doc)*

No experimental flags; the only status flag is **`.network()` DEPRECATED** (+ `streamUntilIdle` deprecated → `stream({untilIdle})`).

## Citations
Sources: [docs/agents/supervisor-agents](https://mastra.ai/docs/agents/supervisor-agents) · [docs/workflows/control-flow](https://mastra.ai/docs/workflows/control-flow) (`.branch`) · [docs/workflows/workflow-state](https://mastra.ai/docs/workflows/workflow-state) · [reference/agents/network](https://mastra.ai/reference/agents/network) (deprecated). *(`docs/agents/networks` dropped — not in index; `agent.types.d.ts` / `fs-routing` source refs omitted. Links verified in `llms.txt`; v1.50.1.)*
