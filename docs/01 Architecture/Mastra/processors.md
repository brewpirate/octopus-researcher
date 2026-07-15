# Mastra · Processors (verified, v1.50.1)

Verified facts. The pipeline hooks beneath both `code-gating.md` (custom gates) and `guardrails.md` (built-in suite). Stable.

## Configuration
Three agent arrays (each also accepts `({ requestContext }) => Processor[]`):
- **`inputProcessors`** — before the LLM.
- **`outputProcessors`** — during + after the LLM response.
- **`errorProcessors`** — on a provider API error (recover; e.g. `PrefillErrorHandler`).
Per-call `generate`/`stream` arrays **replace** the agent's for that call (framework-managed memory/workspace processors still run around them). `maxProcessorRetries`.

## Execution order + memory interaction
Processors run in array order. With memory enabled: input `[Memory] → [yours]`; output `[yours] → [Memory]`. **Consequence:** an output processor calling `abort()` **skips the memory save** — blocked/bad output is not persisted. (fail-loud friendly)

## Lifecycle hooks (custom `Processor`)
- `processInput()` — once before the loop; modify messages / systemMessages; `abort()`.
- `processInputStep()` — **each step** (incl. tool continuations); return per-step overrides (`model`, `toolChoice`, `tools`, `systemMessages`). `prepareStep` on generate/stream = shorthand. *(durable: closure lost cross-process — see `loop-and-steering.md`.)*
- `processLLMRequest()` — rewrite the outbound prompt (**transient**, not persisted); provider-compat/normalization; `abort()`→tripwire.
- `processLLMResponse()` — after the provider call; `state` shared with the request hook; `fromCache` flag.
- `processOutputResult()` — after generation; gets `result` (`text`, `usage`, `finishReason`, `steps[].toolCalls/toolResults`).
- `processOutputStream()` — per streamed chunk.
- Text lives in `message.content.parts` (`part.type === 'text'`); `content.content` is a legacy fallback.
- `abort(reason)` → tripwire (`result.tripwire` / `tripwire` chunk).

## Relevance to our design (facts, not decided)
- **#7/#8 gates** = custom **output processors** (`processOutputResult` + `abort()`): citation-integrity, fetch-verification. The memory-ordering means a gate's `abort()` also prevents persisting bad output.
- **Deterministic usage/budget accounting (the hard-cap mechanism):** `processOutputResult().result.usage` and per-step `result.steps[]` give **exact, synchronous** token counts → accumulate per agent-step in **workflow state** and hard-stop when the budget is hit. Tighter than `CostGuardProcessor` (async/approximate, `guardrails.md`) → the concrete answer for **budget = HARD ceiling** (D3/D11).
- **Per-step control** (`processInputStep`/`prepareStep`) — force `toolChoice`, switch model per step (durable caveat applies).
- **`errorProcessors`** — provider-error recovery (weigh against fail-loud #8).

## Citations
Sources: [docs/agents/processors](https://mastra.ai/docs/agents/processors) · [reference/processors/processor-interface](https://mastra.ai/reference/processors/processor-interface). *(Links verified in `llms.txt`; v1.50.1.)*
