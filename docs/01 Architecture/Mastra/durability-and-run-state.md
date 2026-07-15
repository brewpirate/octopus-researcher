# Mastra · Durability & Run-State (verified, v1.50.1)

Verified facts; run-state design **deferred**.

## Restart survival — conditional
Mastra persists workflow execution as a **snapshot** (`WorkflowRunState`) to the configured `storage`. Rehydrate: `workflow.getWorkflowRunById(runId)` / `storage.getStore('workflows').loadWorkflowSnapshot({runId, workflowName})` → `workflow.createRun({runId})` → `run.resume()`.
- **HARD CAVEAT:** a snapshot persists **only while SUSPENDED/waiting**; it is **DELETED on terminal state**. Only *suspended* runs are restart-survivable from storage.
- Requires a **persistent** storage provider (`LibSQLStore` `file:`/turso, Postgres). Default in-memory / LibSQL `:memory:` lose snapshots on restart.
- Table: `mastra_workflow_snapshot` (constant `TABLE_WORKFLOW_SNAPSHOT`; docs prose says `workflow_snapshots` — trust the constant).

## Durable agents (BETA, 1.45.0)
`createDurableAgent({agent})` (`@mastra/core/agent/durable`) — loop inside a durable workflow, state persisted, events over PubSub (`observe(runId)` to reconnect). Variants: `createEventedAgent` (fire-and-forget, non-blocking), `createInngestAgent` (production).
- Resumable-stream **replay** across restart needs a persistent cache (`RedisServerCache`); in-memory default = single process.
- Non-serializable per-run closures (`stopWhen`, `prepareStep`, `requireToolApproval` fn, `delegation`, `abortSignal`, `isTaskComplete`) **lost on cross-process/restart resume** → JSON-safe shadows only (`maxSteps`).

## Suspend/resume / HITL
- Workflow: `createStep({ suspendSchema, resumeSchema, execute:({ suspend, resumeData }) })`; `await suspend(payload)` pauses+snapshots (status `suspended`); `run.resume({ step, resumeData })`. `.sleep()/.sleepUntil()` = status `waiting`.
- Agent HITL: `requireToolApproval` + `agent.listSuspendedRuns()` (storage-backed, survives restart, 1.43.0) → `approveToolCall()/declineToolCall()` or `resumeStream(data, { runId })`.
- **No `finishReason:'suspended'`** — surfaces via `status==='suspended'`, stream chunks (`tool-call-suspended` / `*-execution-suspended`), `onSuspended`, `listSuspendedRuns()`.

## Reading run state
`workflow.getWorkflowRunById(runId, { fields? })` → `WorkflowState`; `listWorkflowRuns`, `listActiveWorkflowRuns`, `deleteWorkflowRunById`; `createWorkflowStateReader(state)`. `isFromInMemory:true` = a live run (approximate; `steps` `{}`).

## Implications for run-state (options, not decided)
- Mastra's snapshot store **covers suspend/resume + HITL recovery** queried by `runId` — no separate store needed *for that*.
- It **deletes terminal-run snapshots** — so **IF** completed-run **history** is wanted (product history, dev-dashboard compare), that history is not in Mastra's store; a separate store keyed by `runId` would be required. (This is the open question behind D9 — stated as a fact, not decided here.)
- Durable runs require a **persistent storage provider** (LibSQL file/turso or Postgres).

## Citations
Sources: [docs/workflows/snapshots](https://mastra.ai/docs/workflows/snapshots) · [docs/workflows/suspend-and-resume](https://mastra.ai/docs/workflows/suspend-and-resume) · [reference/agents/durable-agent](https://mastra.ai/reference/agents/durable-agent) · [reference/agents/listSuspendedRuns](https://mastra.ai/reference/agents/listSuspendedRuns). Type refs (source, not doc pages): `workflow.d.ts`, `stream/types.d.ts` (`MastraFinishReason`), `storage/constants.d.ts`. **Beta:** durable agents (1.45.0). *(Links verified in `llms.txt`; v1.50.1.)*
