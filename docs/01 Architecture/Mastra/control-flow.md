# Mastra · Workflow Control-Flow (verified, v1.50.1)

Verified facts. The vocabulary for composing `createStep` units into a `createWorkflow(...).<flow>.commit()`. Stable.

## Schema chaining (core rule)
A step's `outputSchema` must match the next step's `inputSchema`; the workflow's in/out schemas match the first/last step. Bridge mismatches with `.map()`.

## Constructs
- **`.then(step)`** — sequential; each step gets the previous output.
- **`.parallel([a, b])`** — concurrent; **all must complete**; output is `{ [stepId]: output }`. **Failure: any step throwing fails the whole block** → resilient pattern: try/catch *inside* each step, return a typed `{ result, failed }`, and let the downstream step filter failures.
- **`.branch([[cond, step], …])`** — one branch runs (first `true` condition; evaluated in order); branch steps share I/O schema; output keyed by the executed step's id.
- **`.dountil(step, cond)` / `.dowhile(step, cond)`** — loop until/while; `cond(params & { iterationCount })`; step runs ≥once; enforce a cap via `iterationCount`.
- **`.foreach(step, { concurrency=1 })`** — run `step` per array item; output = array in input order; follow with `.then`/`.map` to aggregate (the next step receives the whole array).
- **`.map(fn)`** — reshape between steps; helpers `getStepResult()`, `getInitData()`, `mapVariable()`.
- **`.sleep()/.sleepUntil()`** — pause (status `waiting`, distinct from `suspended`).
- **Nested workflows** — a whole workflow is usable as a step.

## Relevance to our design (facts, not decided)
- **Research loop** → `.then(plan).dountil(research→evaluate).then(aggregateStep).then(synthesize)` (the loop + the code-gated aggregate step, `code-gating.md`).
- **Escalation** → `.branch` to a higher-tier nested workflow (`orchestration.md`).
- **Decomposition** (idea→angles / topic→sub-topics) → `.foreach` (per sub-unit; `concurrency` to fan out) or `.parallel` (fixed set); each sub-unit could be a nested workflow. The **resilient try/catch pattern** keeps one failed sub-unit from failing the whole → supports partial / honest-negative.
- **Aggregate after gather** → `.then(aggregateStep)` naturally follows a `.foreach`/`.parallel` gather (array → computed result).

## Citations
Sources: [docs/workflows/control-flow](https://mastra.ai/docs/workflows/control-flow) · reference/workflows/workflow-methods — [then](https://mastra.ai/reference/workflows/workflow-methods/then) / [parallel](https://mastra.ai/reference/workflows/workflow-methods/parallel) / [branch](https://mastra.ai/reference/workflows/workflow-methods/branch) / [dountil](https://mastra.ai/reference/workflows/workflow-methods/dountil) / [dowhile](https://mastra.ai/reference/workflows/workflow-methods/dowhile) / [foreach](https://mastra.ai/reference/workflows/workflow-methods/foreach) / [map](https://mastra.ai/reference/workflows/workflow-methods/map). *(Links verified in `llms.txt`; v1.50.1.)*
