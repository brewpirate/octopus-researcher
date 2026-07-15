# Mastra · Guardrails (verified, v1.50.1)

Verified facts + options. Built on **processors** (see `code-gating.md`); stable.

## Built-in processors (a suite, `@mastra/core/processors`)
- **Input:** `UnicodeNormalizer`, `PromptInjectionDetector` (LLM), `LanguageDetector` (LLM).
- **Output:** `BatchPartsProcessor`, `SystemPromptScrubber` (LLM).
- **Hybrid (input/output):** `ModerationProcessor` (LLM), `PIIDetector` (LLM), **`CostGuardProcessor`**.

## Strategy + violation model
- **`strategy`:** `block | warn | detect | redact | rewrite | translate`. `block` → calls `abort()` (stops immediately; skips later processors).
- **`onViolation(v)`** — fires on any violation regardless of strategy (alert/log); part of the base Processor interface, so **custom** processors get it too. `ProcessorViolation = { processorId, message, detail }`.
- **Blocked surfacing:** `generate` → `result.tripwire` (`{ reason, processorId }`); `stream` → `tripwire` chunk. (Confirms `MastraFinishReason` includes `'tripwire'`.)

## Relevance to our design (facts, not decided)
- **Our #7/#8 gates** (fetch-verification, citation-integrity) → **custom processors** with `block`/`abort()` + `onViolation` (→ log to LogTape). Confirms `code-gating.md`'s "gates = processors" and gives the tripwire-surfacing mechanism.
- **`CostGuardProcessor` ↔ the budget cap (D3/D11):** monitors cumulative estimated cost, blocks/warns at a limit. **CAVEAT: approximate** (metrics persisted async → a fast agent may briefly *exceed*) and **requires observability storage** (`getMetricAggregate`). For a **HARD** ceiling the deterministic mechanism is instead **accumulating `processOutputResult().result.usage` per step in workflow state** (synchronous hard-stop — `processors.md`); CostGuard suits soft warn/monitor.
- **Prompt-injection detection** is relevant — we fetch **untrusted web pages** (injection risk in fetched content) — but it's LLM-based (cost/latency); optional.
- PII / moderation / language processors are safety/security features: available, not central to the research pipeline.

## Citations
Sources: [docs/agents/guardrails](https://mastra.ai/docs/agents/guardrails) · [docs/agents/processors](https://mastra.ai/docs/agents/processors) · reference/processors — [cost-guard](https://mastra.ai/reference/processors/cost-guard-processor) / [pii-detector](https://mastra.ai/reference/processors/pii-detector) / [moderation](https://mastra.ai/reference/processors/moderation-processor) / [prompt-injection-detector](https://mastra.ai/reference/processors/prompt-injection-detector). *(Links verified in `llms.txt`; v1.50.1.)*
