# Mastra · Tracing (verified, v1.50.1)

Verified facts + options; use **deferred**. The primary observability signal: spans (agents / workflows / tools / model calls) grouped into traces. Emit / routing = `observability.md`; persistence = `storage.md`. Stable.

## Dev inspection (no Studio needed)
`npx mastra api trace list '{"page":0,"perPage":20}'` inspects recent traces from the CLI (needs a running server + observability configured; `npx mastra dev` or `--url`). `--schema` for filter shapes.

## Sampling (config-level `sampling`)
`always` (dev) / `never` (off) / `ratio {probability}` (prod subset) / `custom {sampler:(opts)=>bool}` (by metadata, e.g. userTier). Balances cost vs visibility.

## Volume & serialization (cost control)
- `excludeSpanTypes[]` / `spanFilter:(span)=>bool` (runs after `excludeSpanTypes`) — drop span types / custom-filter to cut per-span cost & noise; `includeInternalSpans` opts Mastra-internal spans in.
- `serializationOptions` truncates span I/O by default: `maxStringLength 1024`, `maxDepth 6`, `maxArrayLength 50`, `maxObjectKeys 50` → **trace payloads are bounded; traces are NOT the data store (D9 is)**.

## Span model & event bus
- **`SpanType`:** `AGENT_RUN` · `WORKFLOW_RUN`/`_STEP`/`_CONDITIONAL`/`_PARALLEL`/`_LOOP`/`_SLEEP`/`_WAIT_EVENT` · `MODEL_GENERATION`/`_STEP`/`_CHUNK` · `TOOL_CALL` / `MCP_TOOL_CALL` / `CLIENT_`/`PROVIDER_TOOL_CALL` · `PROCESSOR_RUN` · `GENERIC`. These are the values for `excludeSpanTypes`. Unsampled → a **NO-OP span** (`isValid=false`), so `currentSpan?.update()` is always safe.
- **Unified event bus:** exporters receive typed events — `TracingEvent` (spans), `LogEvent`, `MetricEvent`, **`ScoreEvent`** (eval scores), `FeedbackEvent`, `ObservabilityDropEvent`. One bus, one exporter surface.

## Enrichment
- **Metadata:** `context.tracingContext.currentSpan?.update({ metadata })` per span; shown in all exporters.
- **`requestContextKeys`** (config + per-request `tracingOptions.requestContextKeys`) — auto-extract RequestContext values (dot-notation nested) as span metadata. Explicit metadata wins.
- **`environment`** on Mastra → tags all signals with deployment env (falls back to `NODE_ENV`).
- **Tags** (`tracingOptions.tags`) — root-span-only string labels; **Langfuse native `tags` field**; combinable with metadata.
- **`hideInput` / `hideOutput`** (`tracingOptions`) — exclude I/O from all spans (PII / credentials); complements `SensitiveDataFilter` (`observability.md`).

## Relevance to our design (facts, not decided)
- **Partly fills the dev-inspect gap (D1):** `npx mastra api trace list` gives per-trace inspection **out-of-box** — no custom CLI. With `MastraStorageExporter` on the LibSQL `default` (realtime traces, no DuckDB — `storage.md`), dev trace inspection works with zero extra infra. Reduces what the eval-harness / CLI must build.
- **Correlation = our `runId` discipline:** `requestContextKeys:['runId','subject','tier',…]` auto-attaches run identity to every span; **tags** give Langfuse-native filtering per run. Matches the runId spine (D9, `logging.md` mixin).
- **Sampling via `configSelector`:** `always` in dev, `never` / low-ratio in prod → cheap. Ties to the dev-only observability posture (D2).
- **Redaction (on by default):** the registry auto-applies `SensitiveDataFilter` to **every** config (`sensitiveDataFilter:true`; opt out `false` or customize) — secrets / PII redacted pre-export. Plus per-call `hideInput` / `hideOutput`. Keeps untrusted fetched content out of Langfuse traces.
- **Eval scores ride the trace bus (bridge to scorers):** `ScoreEvent` / `ExportedScore` carry `traceId` / `spanId` → scores are **trace-correlated** and natively exportable (e.g. to Langfuse). Scorers / evals plug into the same observability path — not a separate pipe.
- **Fail-loud on dropped signals:** `ObservabilityDropEvent` (`unsupported-storage` / `retry-exhausted`) via `onDroppedEvent` → surface to alerting. Catches e.g. routing scores to a store whose domain doesn't support them (`storage.md` domain matrix).

## Citations
Sources: [docs/observability/tracing/overview](https://mastra.ai/docs/observability/tracing/overview) · [reference/observability/tracing/configuration](https://mastra.ai/reference/observability/tracing/configuration) · [interfaces](https://mastra.ai/reference/observability/tracing/interfaces). Symbols: `SpanType`, `ScoreEvent` / `ExportedScore`, `ObservabilityDropEvent`, `sensitiveDataFilter`, `mastra api trace list`. *(Links verified in `llms.txt`; v1.50.1.)*
