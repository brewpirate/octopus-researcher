# Mastra · Loop & Steering (verified, v1.50.1)

Verified facts + options; the loop-primitive choice is **deferred**.

## Loop primitive — two options
**Option A — WORKFLOW.** `createWorkflow` (`@mastra/core/workflows`): `.then(step)` (plan/synthesize), `.dountil(step, cond)` / `.dowhile(step, cond)` (research→evaluate), `.commit()`. Condition `(params & { iterationCount }) => Promise<boolean>`; `iterationCount` 1-based; step runs **≥once** before it. Iteration cap = *your code* (`iterationCount >= N || evaluation.done`). Stop with `run.cancel()`.
**Option B — AGENT LOOP.** `agent.generate`/`stream` + `maxSteps` / `stopWhen`. The model decides tool calls; caps are soft; in-loop steering hooks below.
**Tradeoff:** A = code-gated, hard-capped, deterministic, durable/resumable; B = model-driven, flexible, fewer explicit edges. *(decision deferred)*

## Steering — NON-durable agent loop (stable)
- `onIterationComplete(ctx) → { continue?, feedback? }` — `continue:false` stops even if the model wants more; `feedback` injected before next iteration to redirect.
- `stopWhen` (step/token/custom), `prepareStep` (reconfigure each step), `abortSignal`+`onAbort` (hard cancel — also kills in-flight subagents), `isTaskComplete` (scorer auto-stop + feedback).

## Steering — DURABLE loop (verified caveats)
- **`onIterationComplete` is observation-only** — `{continue:false}`/`feedback` ignored.
- `stopWhen`/`prepareStep`/`requireToolApproval(fn)`/`isTaskComplete`/`delegation` are in-process closures → **lost cross-process/after-restart → degrade to `maxSteps` only.**
- **Stop** a durable run: `DurableAgentStreamResult.abort()` (in-process) / workflow `run.cancel()`.
- **Redirect** a durable run: **signals (beta, 1.39.0)** — `agent.sendMessage(...)` injects into the running loop, `queueMessage(...)` next-turn, `AgentController.steer()` = abort+resend. **Requires a shared `LeaseProvider` PubSub (`RedisStreamsPubSub`)** across instances (in-memory PubSub doesn't cross instances → duplicate run).

## Scope fact — escalation ≠ mid-loop steering
The durable caveat concerns steering the **agent loop mid-iteration**. Escalation (detect-stall + bump-tier) *can* be expressed at the **workflow layer** (observe + `.branch`, see `orchestration.md`) — a different mechanism. So whether the caveat is in scope depends on which loop-primitive option is chosen.

## Citations
Sources: [reference/workflows/workflow-methods/dountil](https://mastra.ai/reference/workflows/workflow-methods/dountil) · [dowhile](https://mastra.ai/reference/workflows/workflow-methods/dowhile) · [reference/agents/generate](https://mastra.ai/reference/agents/generate) · [reference/agents/durable-agent](https://mastra.ai/reference/agents/durable-agent) (observation-only) · [docs/long-running-agents/signals](https://mastra.ai/docs/long-running-agents/signals). **Beta:** durable agents (1.45.0), signals (1.39.0); workflows + steering hooks stable. *(Links verified in `llms.txt`; v1.50.1.)*
