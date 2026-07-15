# Mastra · Logging / PinoLogger (verified, v1.50.1)

Verified facts. The **framework logger** (D10). `new PinoLogger({...})` from `@mastra/loggers`; set on `new Mastra({ logger })`. Stable.

## API
`PinoLogger({ name, level, transports?, overrideDefaultTransports?, formatters?, redact?, prettyPrint?, mixin?, customLevels? })`.
- **level:** `debug | info | warn | error` (minimum). `customLevels` (e.g. `audit: 35`) forwarded to Pino, but `PinoLogger` exposes only the 4 — subclass to expose extras.
- **`mixin()`** — merges fields into **every** log line: the **`runId`/`traceId` correlation hook**.
- **`redact`** — Pino redact for sensitive fields (secret-scrubbing).
- **`prettyPrint`** — default `true`; **`false` → raw JSON lines** (for aggregators).
- **Structured call:** `logger.info(message, { destinationPath, type, runId })`; transports can filter by `destinationPath` / `type` / `runId`.
- **Query:** `mastra.getLogger()`, `listLogs()`, `listLogsByRunId()` — query framework logs by run.

## Transports
- **console** (default; `overrideDefaultTransports:true` disables it).
- **`FileTransport`** (`@mastra/loggers/file`, `{ path }`).
- **`UpstashTransport`** (remote Redis list).
- **Custom** via `createCustomTransport` (`@mastra/core/loggers`) — e.g. `pino-sentry-transport` → Sentry.

## Relevance to our design (facts, not decided)
- Pino = the **framework logger** (D10, kept clean of our debug data). `mixin(() => ({ runId }))` + `listLogsByRunId()` support the **`runId`-correlation** discipline.
- **`redact`** covers secret-scrubbing in framework logs.
- **Custom/Sentry transport** is a candidate for the **prod custom-error path** (D10 open item), separate from dev LogTape `.jsonl`.
- Note: Pino *can* emit JSON lines (`prettyPrint:false` + `FileTransport`), but D10 keeps **Pino = framework / LogTape = our-debug `.jsonl`** (separation) — an implementation choice, not forced.

## Citations
Sources: [reference/logging/pino-logger](https://mastra.ai/reference/logging/pino-logger) · [reference/core/listLogsByRunId](https://mastra.ai/reference/core/listLogsByRunId). *(Links verified in `llms.txt`; v1.50.1.)*
