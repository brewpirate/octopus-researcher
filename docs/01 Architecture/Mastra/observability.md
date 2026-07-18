# Mastra · Observability config (verified, v1.50.1)

Verified facts + options; use **deferred**. `new Observability({ configs, configSelector })` on the Mastra instance — the **emit / routing** layer (traces / logs / metrics). Persistence is `storage.md`; framework logs are `logging.md`. Stable.

## Config shape
Each named config: `serviceName`, `sampling`, `exporters[]`, `spanOutputProcessors[]`, `requestContextKeys[]`, span filters (`excludeSpanTypes` / `spanFilter` / `includeInternalSpans`), `serializationOptions` (I/O truncation), `logging:{ enabled, level }`. A **`SensitiveDataFilter` is auto-applied to every config by default** (registry `sensitiveDataFilter`; opt out `false`).

## Exporters (compose freely)
Multiple exporters run together — e.g. `[MastraStorageExporter(), MastraPlatformExporter(), LangfuseExporter(), ArizeExporter()]`:
- **`MastraStorageExporter`** (`@mastra/observability`) → own observability store (Studio).
- **`MastraPlatformExporter`** → hosted Mastra platform.
- **`LangfuseExporter`** (`@mastra/langfuse`) → Langfuse. Zero-config from `LANGFUSE_PUBLIC_KEY` / `SECRET_KEY` / `BASE_URL`, or explicit `{ publicKey, secretKey, baseUrl, realtime, flushAt, flushInterval, environment, release }`. **`baseUrl` → self-hosted Langfuse OSS**; `realtime:true` for immediate dev export. Spans with a `model` attr map to Langfuse **generations** (token usage), others to spans.
- **`ArizeExporter`** (`@mastra/arize`), etc.

## Multi-config routing
`configSelector: () => process.env.NODE_ENV` selects the active config at runtime → different exporters / sampling per environment or request type.

Serverless: `await mastra.observability.flush()` before pause / exit; use external (not file) storage. (N/A for our single Node server, D11.)

## Relevance to our design (facts, not decided)
- **Confirms the Langfuse *emit* path (D2):** `LangfuseExporter` (`@mastra/langfuse`) is the native trace exporter → matches `06 stack-decisions` "`@mastra/langfuse` (emit) + `@langfuse/client` (read)". Exporters compose, so Langfuse + Studio can run together.
- **One `@mastra/langfuse` dep covers emit *and* read:** the exporter's **`.client`** returns a `LangfuseClient` (our D2 read path) for querying traces + **prompt management, datasets, and evaluations**. → **Langfuse datasets / evals could back the eval harness** (`src/eval/`, D1 dev-inspect) natively, not just trace-sink. `withLangfusePrompt({ name, version })` optionally links generations to Langfuse-managed prompts (we have our own `prompts.ts`, so optional).
- **`configSelector` = the concrete "dev-only Langfuse" mechanism (D2):** put `LangfuseExporter` in a `development` config only, drop it in `production` — env-selected at runtime. No custom gating needed.
- **`SensitiveDataFilter` is on by default** (registry-level, every config) — secrets / PII redacted from spans pre-export; opt out with `sensitiveDataFilter:false`. Good default given we trace runs over untrusted fetched content.
- **`logging` here ≠ Pino / LogTape:** forwards logs to the *observability store* (**defaults on at `debug`** → set `enabled:false` / raise `level` so our debug stays on LogTape jsonl, not the store). Framework logs stay on `PinoLogger` (`logging.md`). Three distinct sinks — don't conflate.

## Citations
Sources: [docs/observability/config](https://mastra.ai/docs/observability/config) · [reference/observability/tracing/configuration](https://mastra.ai/reference/observability/tracing/configuration) · [reference/observability/tracing/exporters/langfuse](https://mastra.ai/reference/observability/tracing/exporters/langfuse). Symbols: `Observability`, `MastraStorageExporter`, `MastraPlatformExporter`, `LangfuseExporter`, `SensitiveDataFilter`, `configSelector`. *(Links verified in `llms.txt`; v1.50.1.)*
