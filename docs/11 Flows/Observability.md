# 11 · Flows · Observability (as built)

The **app-time tracing edge**: how a running research workflow emits spans and where
they go. Companion to `Research Workflow.md` (the pipeline this traces) and
`docs/08 Decisions/README.md` D2 (the decision). This doc is the *as-built* data +
control flow of tracing, with receipts. Claims are tagged `PROVEN` (verified this
session, receipt cited), `ACCEPTED-BET` (chosen, unproven), or `OPEN` (not built yet).

**Through-line: tracing is dev-only, opt-in by env, and safe by default.** Nothing is
exported unless both Langfuse keys are present; end users never see it; untrusted fetched
content is kept out of spans by the framework's auto-applied filter. Source of every
app-time claim below: `src/mastra/index.ts`.

**Read this first — two different Langfuse paths.** "Langfuse" appears in two unrelated
places and conflating them is the mistake this doc exists to prevent:

- **APP-TIME (this doc)** — the live `mastra` instance traces real research runs via an
  `Observability` config + `LangfuseExporter`, wired in `src/mastra/index.ts`.
- **EVAL-TIME (not this doc)** — the eval harness (`src/eval/experiment.ts`) stands up its
  *own* `LangfuseSpanProcessor` to export per-item traces so the server-side judges have
  something to score. That is a separate OTel pipeline in a separate short-lived process.
  See `docs/10 Evaluation/Eval Pipeline.md` — do not duplicate it here.

`PROVEN` — the two are distinct code paths: app-time `new Observability({...LangfuseExporter...})`
(`src/mastra/index.ts:29-45`) vs. eval-time `new LangfuseSpanProcessor({ exportMode: 'immediate' })`
(`src/eval/experiment.ts:36,62-63`).

## The trace data path — spans → exporter → self-hosted Langfuse

When tracing is wired, every Mastra workflow/agent operation produces spans; the
`Observability` config routes them through the `LangfuseExporter` to the self-hosted
Langfuse instance. Which system handles what, and the data on each edge:

```mermaid
flowchart TB
  subgraph PROC["Our process — the live mastra instance (src/mastra/index.ts)"]
    WF["researchWorkflow + synthesizer agent<br/>run under requestContext"]
    OBS["Observability config 'development'<br/>serviceName: octopus-researcher<br/>requestContextKeys: ['researchRunId']"]
    FILT["SensitiveDataFilter (framework auto-applied)<br/>strips untrusted fetched content"]
    EXP["LangfuseExporter<br/>realtime: true"]
  end
  subgraph LF["Langfuse self-hosted — rent the store"]
    API["ingestion + API (LANGFUSE_BASE_URL)"]
    UI["UI — trace detail, filter by researchRunId"]
  end

  WF -->|"workflow/agent spans (OTel)"| OBS
  OBS -->|"spans + researchRunId attribute"| FILT
  FILT -->|"redacted spans"| EXP
  EXP -->|"trace batches (publicKey/secretKey auth)"| API
  API --> UI
```

*Boundary: the workflow, the Observability config, and the choice of exporter are ours;
the span/filter machinery and the Langfuse store are external. We author what to key on
(`researchRunId`) and what NOT to leak (the filter default); the framework and Langfuse do
the rest.* `PROVEN` — `serviceName`, `requestContextKeys`, `LangfuseExporter`
(`publicKey`/`secretKey`/`baseUrl`/`realtime: true`) all at `src/mastra/index.ts:31-42`.

## Gating logic — tracing is wired ONLY when the keys are present

The load-bearing safety property: a deployment without Langfuse credentials **never
exports**. The `observability` key is conditionally spread onto the `Mastra` constructor
— present only when `langfuseConfigured` is true, absent otherwise. There is no runtime
"disabled exporter" object to misfire; the wiring simply does not exist without keys.

```mermaid
flowchart TB
  ENV{"LANGFUSE_PUBLIC_KEY<br/>AND LANGFUSE_SECRET_KEY<br/>both set?"}
  ENV -->|"no"| OFF["langfuseConfigured = false<br/>...(false ? {...} : {})<br/>→ NO observability key on Mastra<br/>→ zero spans exported"]
  ENV -->|"yes"| ON["langfuseConfigured = true<br/>observability: new Observability({...})"]
  ON --> SEL["configSelector() → 'development'<br/>picks the one declared config"]
  SEL --> DEV["config 'development'<br/>LangfuseExporter active"]
```

*Two independent gates: (1) the boolean env check decides whether the `observability` key
exists at all; (2) `configSelector` decides which named config is active. Today only
`development` is declared, and the selector is a constant `() => 'development'` — a future
`production` config could be added and left unselected (or gated), so prod stays dark
until deliberately turned on.* `PROVEN` — `langfuseConfigured = Boolean(process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY)`
(`src/mastra/index.ts:18-20`); conditional spread `...(langfuseConfigured ? {...} : {})`
(`src/mastra/index.ts:27-47`); `configSelector: (): string => 'development'`
(`src/mastra/index.ts:44`). Decision context: D2 — "Dev-only — end users never see it;
NOT a product dependency" (`docs/08 Decisions/README.md:10`, `ACCEPTED-BET`).

## Data handling / safety — what rides the spans, what stays off them

Two deliberate data rules on the trace edge:

- **runId correlation IN.** `requestContextKeys: ['researchRunId']` lifts our internal run
  id out of `requestContext` and attaches it to every span as a queryable attribute, so a
  trace is filterable by *our* run identity — not just the Mastra engine's opaque runId.
  `PROVEN` — `requestContextKeys: ['researchRunId']` (`src/mastra/index.ts:33`); rationale
  spelled out at `src/config-schema.ts:204-207` ("makes traces filterable by our internal
  run id; the built-in trace routes otherwise key only by the Mastra engine runId").
- **Untrusted fetched content OUT.** Retrieval pulls arbitrary web pages (see
  `Retrieval.md`). The Mastra `Observability` stack auto-applies a `SensitiveDataFilter`,
  so that fetched content is redacted from spans rather than shipped verbatim to Langfuse.
  We do not configure or disable it — the safe default stands. `ACCEPTED-BET` — the
  as-built config sets no filter override (`src/mastra/index.ts:29-45`) and the intent is
  documented (`src/mastra/index.ts:16`); the auto-apply is framework behavior in
  `@mastra/observability`, not independently read this session — verify against the
  framework before relying on exact redaction shape.

```mermaid
sequenceDiagram
  participant R as Research run (our process)
  participant O as Observability 'development'
  participant F as SensitiveDataFilter
  participant X as LangfuseExporter
  participant L as Langfuse (self-hosted)

  R->>O: span (op + inputs, requestContext carries researchRunId)
  O->>O: attach researchRunId as span attribute
  O->>F: hand span to filter
  F-->>X: span with untrusted content redacted
  X->>L: export (realtime) authenticated by public/secret key
  Note over L: trace queryable by researchRunId; no raw fetched page bodies
```

## Boundaries — ours vs. external/injected

- **Ours:** the `Observability` config (serviceName, the `researchRunId` key choice, the
  exporter selection), and the env gate. All in `src/mastra/index.ts`.
- **External / framework:** span generation, `SensitiveDataFilter`, and the
  `LangfuseExporter` transport are `@mastra/*` packages; the store + UI are the self-hosted
  Langfuse stack (`LANGFUSE_BASE_URL`). Infra hardening for that stack is D15 — see
  `docs/10 Evaluation/Eval Pipeline.md` (Infra) and `docs/08 Decisions/README.md:23`.
- **Injected at runtime:** `LANGFUSE_PUBLIC_KEY` / `LANGFUSE_SECRET_KEY` / `LANGFUSE_BASE_URL`
  from env; `researchRunId` from per-run `requestContext`.
- **Not this flow:** eval-time trace export (`docs/10 Evaluation/Eval Pipeline.md`); the
  dev dashboard that deep-links to these traces (D8, see `Benchmark Dashboard.md`); the
  two log-sink loggers, which are a separate telemetry stream from tracing (D10,
  `docs/08 Decisions/README.md:18`). Central pipeline schemas that flow through the traced
  workflow live in `src/mastra/schemas/research.schema.ts` — see `Research Workflow.md`.

## Open / follow-ups

- `OPEN` — **the declared telemetry knobs are not yet wired.** `src/config-schema.ts:187-213`
  declares a `logging` section (`observabilityLevel`, `includeInternalSpans`,
  `requestContextKeys`) whose comment claims it is "Wired in index.ts" (`src/config-schema.ts:188`).
  As built, `src/mastra/index.ts` hardcodes `requestContextKeys: ['researchRunId']` and reads
  none of that section — so `includeInternalSpans`/`observabilityLevel` have no effect and
  schema/impl are out of sync. Wire index.ts to the parsed config (or fix the comment). The
  config schema itself is documented in `Configuration.md`.
- `OPEN` — **no `production` observability config exists.** `configSelector` is a constant
  `() => 'development'`; there is one declared config. A prod-safe config (sampling, stricter
  redaction, or intentional no-op) is not built.
- `ACCEPTED-BET` — D2 itself is an accepted bet: Langfuse is the first impl behind a
  trace-sink port, chosen for swap-freedom (kill/keep criteria at
  `docs/08 Decisions/README.md:10`). `realtime: true` (`src/mastra/index.ts:39`) is a
  dev-convenience default (immediate flush over batching) — fine for dev, unvalidated at
  higher volume.
