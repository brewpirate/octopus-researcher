# Mastra · Code-Gating (verified, v1.50.1)

Verified facts; mechanism choice **deferred**.

## Mechanisms for running deterministic code
| Mechanism | Guaranteed + model-independent? | Notes |
|---|---|---|
| **Workflow step** (`createStep` + `.then`) | **YES** | plain code in the DAG; always runs in sequence |
| **Processors** (input/output; 8 lifecycle hooks) | YES it fires, scoped to the message pipeline | gate/shape; tripwire via `abort(reason, { retry })` |
| `beforeToolCall` / `afterToolCall` | **NO** — only fires if the model calls a tool | block/audit a call the model *does* make |
| `prepareStep` | partial — runs each step; can force `toolChoice:'required'/'none'` | durable: closure lost on cross-process resume |

Fact: **only a workflow step runs guaranteed + model-independent.** `beforeToolCall` cannot force an operation the model never calls — this is *why* a model-discretion tool (v1's `aggregate_records`) can be skipped.

## Interleaving code + agents
Workflow **steps wrapping agent calls**: `createStep(agent, { structuredOutput: { schema } })`, or `getAgent(id).generate()` inside a step's `execute`; chain code steps around with `.then()` / `.map()`.

## Implications (options, not decided)
- **IF** an operation must fire **regardless of model choices** (e.g. aggregate when tabular records + a count exist), the only guaranteeing mechanism is a **workflow step**.
- Message-pipeline **gates** (fetch-verification, citation-integrity, #7/#8) can be **processors** with the `abort` tripwire.
- These are the mechanism options; whether/where to apply them is a `02 Workflows` design choice.

No experimental flags — `createStep`/workflows, Processor interface, `ToolHooks`, `prepareStep` all **stable** at 1.50.1.

## Citations
Sources: [docs/workflows/agents-and-tools](https://mastra.ai/docs/workflows/agents-and-tools) · [docs/agents/processors](https://mastra.ai/docs/agents/processors) · [reference/workflows/step](https://mastra.ai/reference/workflows/step) · [reference/processors/processor-interface](https://mastra.ai/reference/processors/processor-interface) · [reference/agents/agent](https://mastra.ai/reference/agents/agent) (`ToolHooks`). *(Links verified in `llms.txt`; v1.50.1.)*
