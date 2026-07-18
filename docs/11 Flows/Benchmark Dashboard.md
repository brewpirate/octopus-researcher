# 11 · Flows · Benchmark Dashboard (as built)

The **dev-facing read/trigger surface** for the eval system: a tiny server-rendered
dashboard at `/bench` that (1) *fires* eval runs by spawning the harness and (2) *reads
back* the scores those runs write to Langfuse. Companion to
`docs/10 Evaluation/Eval Pipeline.md` (the measurement system this dashboard drives) and to
`Research Workflow.md` (the pipeline under test). *As-built* data + control flow, with
receipts. Claims are tagged `PROVEN` (verified by reading the source this session, receipt
cited), `ACCEPTED-BET` (chosen, unproven), or `OPEN`.

**Through-line: read the store, don't rebuild it.** The dashboard owns no scoring and no
score storage. It launches the harness (`src/eval/experiment.ts`) and reads runs + scores from
the self-hosted Langfuse REST API, deep-linking into Langfuse for trace views rather than
re-rendering them. Source of every claim below: `src/mastra/server/benchmark-site.ts` and
`src/mastra/index.ts`.

## Boundaries — ours vs. external

- **Ours (process):** the `/bench` routes run inside our Mastra/Hono dev server. The route
  table is `benchmarkRoutes`, wired via `server: { apiRoutes: benchmarkRoutes }`
  (`index.ts:25`). `PROVEN`.
- **Ours (child process):** the harness the dashboard spawns — `src/eval/experiment.ts` — runs
  in a *separate* detached Node process, not inside the request. `PROVEN`
  (`benchmark-site.ts:452-465`).
- **External (rented store):** the Langfuse self-hosted instance. All run + score data is
  read from its public REST API over basic auth (`benchmark-site.ts:70-79`). `PROVEN`.
- **NOT a data source for `/bench`:** `octopus.db`. The Mastra server is configured with a
  LibSQL store at `file:./octopus.db` (`index.ts:26`), and that backs the *host* server
  (agents/workflows/telemetry storage), but the benchmark routes never query it — the file
  imports only `node:child_process`, `node:fs`, `node:path`, and `registerApiRoute`
  (`benchmark-site.ts:1-4`), and every data call goes to Langfuse. `PROVEN` — treat the
  dashboard as a pure Langfuse reader; `octopus.db` is the server it rides on, not its data.

## Route map — what each route hits

Four routes. One serves the shell page; two are HTMX read fragments backed by Langfuse; one
is the POST trigger that spawns the harness.

```mermaid
flowchart TB
  subgraph BROWSER["Browser (HTMX + Alpine, CDN, no build)"]
    PAGE["/bench shell page<br/>polls #runs every 15s"]
  end
  subgraph SRV["Our Mastra/Hono dev server — benchmarkRoutes"]
    R0["GET /bench<br/>-> page() HTML"]
    R1["GET /bench/runs?dataset=<br/>-> runsFragment"]
    R2["GET /bench/runs/:runName?dataset=<br/>-> detailFragment"]
    R3["POST /bench/eval<br/>-> launchEvalRun"]
  end
  subgraph LF["Langfuse self-hosted — public REST API"]
    D1["/datasets/:name/runs"]
    D2["/datasets/:name/runs/:runName<br/>(datasetRunItems)"]
    D3["/v2/scores (paged / by traceId)"]
    D4["/projects (deep-link ids)"]
  end
  CHILD["detached child:<br/>node --import tsx src/eval/experiment.ts"]

  PAGE -->|"GET load + every 15s"| R1
  PAGE -->|"click run name"| R2
  PAGE -->|"submit form"| R3
  R1 --> D1
  R1 --> D2
  R1 --> D3
  R2 --> D2
  R2 --> D3
  R2 --> D4
  R3 -->|"spawn, returns immediately"| CHILD
  CHILD -->|"writes traces + scores"| LF
```

*`PROVEN` — route table `benchmark-site.ts:468-537`; the shell page + its `hx-get`/`hx-post`
targets and the `every 15s` poll trigger at `benchmark-site.ts:291-317`.*

## Read → aggregate → render — the traceId join

The subtle part is joining scores to runs. **Scores carry a `traceId` but no usable
`datasetRunId`** (`benchmark-site.ts:113-114`, and the `Score` interface at `:55-62` has a
`datasetRunId` field that is null in practice). So a run's mean score cannot be looked up by
run id directly; the join goes **through each run's items' trace ids**:

1. `fetchRuns(dataset)` → the recent runs list (`/datasets/:name/runs?limit=15`,
   `benchmark-site.ts:97-103`).
2. `fetchRecentScores()` → a bounded window of recent project scores (up to 10 pages of 100,
   `benchmark-site.ts:115-127`), then `indexScoresByTrace` buckets them into a
   `Map<traceId, Score[]>` (`benchmark-site.ts:151-160`).
3. For each run, `fetchRunDetail` → its `datasetRunItems`, each item carrying a `traceId`
   (`benchmark-site.ts:105-111`, `:49-53`).
4. `aggregateRun` walks the run's items, looks up `scoresByTrace.get(item.traceId)`, and
   averages each score name across the items that have scores (`benchmark-site.ts:162-184`).

```mermaid
sequenceDiagram
  participant B as Browser (#runs, every 15s)
  participant S as runsFragment (our server)
  participant LF as Langfuse REST API

  B->>S: GET /bench/runs?dataset=octopus/eval-ladder
  par fetch in parallel
    S->>LF: GET /datasets/:name/runs?limit=15
    LF-->>S: DatasetRun[]
  and
    S->>LF: GET /v2/scores?limit=100&page=1..10
    LF-->>S: Score[] (each has traceId, no datasetRunId)
  end
  S->>S: indexScoresByTrace -> Map<traceId, Score[]>
  loop each run (bounded, parallel)
    S->>LF: GET /datasets/:name/runs/:runName
    LF-->>S: run + datasetRunItems (each item -> traceId)
  end
  S->>S: aggregateRun: join items.traceId -> scores, mean per score name
  S-->>B: HTMX table fragment (runsTable)
```

*`PROVEN` — the parallel fetch + per-run detail join is `runsFragment`
(`benchmark-site.ts:320-342`); it renders `runsTable` (`:246-258`) with the five
`SCORE_COLUMNS` (`:214-220`: accuracy, invariants_clean, and the three judge scores).*

The **detail** fragment (`GET /bench/runs/:runName`) uses a stricter, unbounded lookup:
instead of the recent-scores window it calls `fetchScoresByTrace(traceId)` once per item
(`/v2/scores?traceId=…`, `benchmark-site.ts:129-136`), so old runs outside the recent window
still show correct per-item scores. It also fetches the cached `projectId()`
(`:83-95`) only to build Langfuse UI deep-links. `PROVEN` — `detailFragment`
(`benchmark-site.ts:344-396`).

*Doc drift flagged:* the file header comment says scores are read "grouped by
`datasetRunId`" (`benchmark-site.ts:14`), but the shipped code joins by `traceId` (the
functions above). The header is stale; the `traceId` join is the truth. `PROVEN`.

## Run-trigger — POST /bench/eval spawns the harness

The trigger never runs the workflow in-request. It validates input against an allowlist,
then spawns the harness as a **detached** child that outlives the HTTP response (a run is
minutes long, one live research pass per item), and returns a success banner immediately.

```mermaid
flowchart TB
  FORM["POST /bench/eval<br/>{ dataset, sample?, seed?, runs? }"] --> V1{"isKnownDataset?<br/>(allowlist)"}
  V1 -->|no| REJ["HTML: Unknown dataset"]
  V1 -->|yes| V2{"simpleqa without sample?"}
  V2 -->|yes| WARN["HTML: set a sample size<br/>(~4.3k pool guard)"]
  V2 -->|no| LAUNCH["launchEvalRun()"]
  subgraph SPAWN["detached child (own Node + tsx loader)"]
    ROOT["findRepoRoot(): walk up to src/eval/experiment.ts"]
    CMD["spawn(process.execPath,<br/>[--import, tsx, --env-file=.env,<br/>src/eval/experiment.ts, --dataset D,<br/>--sample/--seed/--runs …])<br/>cwd = repo root, detached, unref"]
    LOG[".mastra/bench-eval.log<br/>(stdout+stderr)"]
    ROOT --> CMD --> LOG
  end
  LAUNCH --> SPAWN
  LAUNCH --> OK["HTML: ▶ Launched … banner<br/>(list refreshes every 15s)"]
```

*`PROVEN` — validation + the SimpleQA whole-pool nudge at `benchmark-site.ts:509-535`;
`launchEvalRun` spawns `process.execPath` (the server's own Node) with the `tsx` loader and
an **argv array, never a shell string** (no injection surface), from the repo root, logging
to `.mastra/bench-eval.log`, then `child.unref()` (`:419-466`). `positiveIntArg` rejects
non-positive/non-numeric args (`:400-404`); `findRepoRoot` walks up to where
`src/eval/experiment.ts` lives because the dev server's cwd is not the repo root (`:406-417`).*

`process.execPath` + `--import tsx` (over a bare `tsx`) reuses the server's exact Node
binary and resolves `.env` + the TypeScript entry from the repo root regardless of the
server's serving directory (`benchmark-site.ts:443-456`). What the harness does next
(dataset run vs. sampled `experiment.run`, scorers, judge firing) is the subject of
`docs/10 Evaluation/Eval Pipeline.md`. `PROVEN`.

## Data shapes on the edges

Local view types over the Langfuse API (not the central pipeline schemas):
`DatasetRun` (`:39-47`, exposes `metadata.synthesizerModel` as a column, `:231-234`),
`DatasetRunItem` (`:49-53`, carries the join-key `traceId`), `Score` (`:55-62`; numeric
`value` + `traceId`, `datasetRunId` typed but null in practice), and the computed
`RunAggregate` (`:140-144`; `means: Map<scoreName, number>`, rendered as a red→amber→green
color-scaled cell, `scoreColor` `:201-207`). The pipeline contracts these ultimately derive
from (`ResearchResult` etc.) live in `src/mastra/schemas/research.schema.ts`, upstream of
everything this dashboard reads.

## Open / follow-ups

- `PROVEN` limitation — `fetchRecentScores` is a **bounded window** (10×100 scores,
  `:115-127`); the *runs list* aggregates only scores inside that window, so very old runs
  can show blank cells there even though the *detail* view (per-trace fetch) still resolves
  them. `ACCEPTED-BET` that the window is large enough for a dev dashboard.
- `OPEN` — stale header comment (`:14`, "grouped by `datasetRunId`") should be corrected to
  describe the `traceId` join. Doc-only; no behavior impact.
- `PROVEN` — dev-only by design: styling is CDN DaisyUI/Tailwind with no build step
  (`:260-278`), and the header explicitly marks the tool dev-only (`:18-19`). A real
  Tailwind build is deferred (Decision D16).
- Cross-refs: `docs/10 Evaluation/Eval Pipeline.md` (what the spawned harness measures),
  `Research Workflow.md` (the pipeline under test), `Observability.md` (how traces reach
  Langfuse), `Configuration.md` (the `LANGFUSE_*` env this reader depends on), `Retrieval.md`.
