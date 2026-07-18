# 10 · Evaluation · Eval Pipeline (as built)

Companion to `Baseline Questions.md` (which designs the *question ladder*). This doc
describes the *measurement system* that runs that ladder and records scores — what exists
in code today, with receipts. Every claim here is tagged `PROVEN` (ran this session,
receipt cited), `ACCEPTED-BET` (chosen but unproven / needs calibration), or `OPEN`.

**Through-line: own the brain, rent the store.** Scoring logic and declared config live in
the repo (tested, un-gameable, versioned); Langfuse stores traces/scores and gives the
comparison UI. This is the (B) *Scores-via-SDK* path — deliberately not Langfuse's
code-evaluator dispatcher.

## The loop — what runs where

The confusion worth killing up front: **"eval" is two different jobs.** Running the
*workflow* (the system under test — the pipeline that produces the answer) happens **only
in our process**; Langfuse cannot execute our code. Running the *judge evaluators* (LLM
scoring) happens **on Langfuse's worker**, automatically, once traces land. The
deterministic scorers sit with us. Three responsibilities, two systems:

```mermaid
flowchart TB
  subgraph OURS["Our repo / process — own the brain"]
    H["src/eval/experiment.ts<br/>harness + trigger"]
    W["Mastra research workflow<br/>runWorkflow(subject)"]
    S["scorers.ts + invariants.ts<br/>deterministic scoring"]
  end
  subgraph EXT["External services"]
    R["SearXNG / FlareSolverr / Tavily<br/>retrieval"]
    M["synthesizer model"]
  end
  subgraph LF["Langfuse self-hosted — rent the store"]
    API["ingestion + API<br/>datasets · traces · scores"]
    WK["worker<br/>runs LLM-as-judge evaluators"]
    UI["UI<br/>run detail + comparison"]
  end
  J["judge model gpt-4.1-mini<br/>via OpenRouter connection"]

  H -->|fetch dataset items| API
  H --> W
  W --> R
  W --> M
  W -->|ResearchResult| S
  S -->|traces + accuracy/verdict/invariants scores| API
  API -->|trace ingested| WK
  WK -->|judge prompt| J
  J -->|score + reasoning| WK
  WK -->|judge scores| API
  API --> UI
```

*Boundary: the **workflow** and the **deterministic scorers** are ours; the
**LLM-as-judge evaluators** are Langfuse-managed (its worker calls the judge model).
Langfuse never runs the workflow — only scores what the workflow produced.*

End-to-end, in time:

```mermaid
sequenceDiagram
  actor Dev as Dev / Dashboard
  participant H as Harness (our process)
  participant W as Research workflow (our process)
  participant API as Langfuse API + store
  participant WK as Langfuse worker
  participant OR as OpenRouter (judge model)

  Dev->>H: run --dataset X [--sample N]
  H->>API: fetch dataset items
  loop each item (maxConcurrency 2)
    H->>W: runWorkflow(subject)
    W-->>H: ResearchResult
    H->>H: deterministic scorers + invariants
    H->>API: export trace + push accuracy / verdict / invariants
  end
  Note over API,WK: judges fire only on a DATASET run (see below)
  API->>WK: dataset-run item ingested, match active rules
  WK->>OR: judge prompt (gpt-4.1-mini)
  OR-->>WK: score + reasoning
  WK->>API: write judge scores
  Dev->>API: open run in UI (traces + all scores)
```

The harness picks one of two execution paths, and this is **why the judges sometimes do
not run**: the managed evaluator rules are scoped to *dataset runs*, so a sampled subset
run gets the deterministic scores but no judges.

```mermaid
flowchart TB
  START["src/eval/experiment.ts"] --> Q{"--sample given?"}
  Q -->|"no — whole locked set"| DR["dataset.runExperiment()"]
  Q -->|"yes — pool subset"| ER["langfuse.experiment.run(data)"]
  DR --> DRR["Dataset RUN<br/>• native comparison UI<br/>• deterministic scores<br/>• judges FIRE"]
  ER --> ERR["Traces + scores only<br/>• deterministic scores<br/>• judges DO NOT fire<br/>(rules are dataset-run-scoped)"]
```

The one coupling to the (currently throwaway) research pipeline is that single
`runWorkflow(subject)` call in the harness — swappable when the workflow is rebuilt.

## Components

### Dataset — the question store (`PROVEN`)
Two Langfuse datasets, both seeded from the repo (idempotent, stable item ids):

- **`octopus/eval-ladder`** — the E0–E7 discriminating ladder (`src/eval/ladder.ts`). 7/8
  rungs have locked ground truth (E0 Canberra, E1 Mark Rutte, E3 21, E4 68, E5 11,
  E6 1990-09-23, E7 0); E2 is the open-ended judge rung. Item `metadata` carries
  `rungId / scorer / answerType / gradeable / traps / asOf / source`, which the harness
  parses back into an `EvalRung`.
- **`octopus/simpleqa`** — the OpenAI SimpleQA pool (~4326 items, `src/eval/seed-simpleqa.ts`).
  A **sampling pool**, not a gate set: `metadata` carries `pool / topic / answerType` for
  stratified sampling. Never run wholesale (each item is a live research run).

Receipt: both datasets present on the live instance; provision reports the ladder in sync.

### Harness — `src/eval/experiment.ts` (`PROVEN`)
Runs the workflow over a dataset and scores each item, pushing Langfuse scores on a run.

```
npx tsx --env-file=.env src/eval/experiment.ts [--dataset NAME] [--sample N] [--seed S] [--runs K]
```

- `--dataset` (default `octopus/eval-ladder`), `--sample N` (seeded random subset — REQUIRED
  for pools larger than the whole-run guard), `--seed`, `--runs K` (per-item repeats →
  mean/stddev/pass-rate table, the noise floor).
- Whole locked set → a **dataset run** (`dataset.runExperiment`, native comparison UI +
  server-side judges fire). Sampled pool → **`experiment.run` over the subset** (traces +
  scores; no dataset run, and dataset-targeted judges do not fire — deterministic scorers
  still do).
- **OTel trace export is wired** (`LangfuseSpanProcessor` + `forceFlush`). Without it the
  SDK-v4 runner sends no per-item traces, so the server-side judges have nothing to read
  and never fire. Receipt: adding it flipped the judges from idle to producing scores.

Receipt: sampled SimpleQA run (`--dataset octopus/simpleqa --sample 3 --seed 7`) scored
end-to-end and persisted `accuracy`/`invariants_clean`/`verdict` triples.

### Deterministic scorers + invariants (`PROVEN`)
`src/eval/scorers.ts` — `exact-match` (facts), `numeric-list` (counts + a verifiable
per-entity list), `honest-negative` (declined-to-fabricate). `src/eval/invariants.ts`
`checkInvariants` ERRORs on #7/#8 violations (uncited claim, count-shape without
aggregation, silent empty) regardless of score — the hard-gate signal. These catch the
*silent* failures a judge is blind to (a well-cited wrong number).

Known limitation: `exact-match` is a normalized `contains` check — brittle on free-form
SimpleQA answers (dates especially). Tracked as a follow-up (GitHub issue #5).

### LLM-as-judge evaluators (`ACCEPTED-BET`)
Three Langfuse-managed `llm_as_judge` evaluators on `gpt-4.1-mini` via OpenRouter, each a
NUMERIC 0–1 rubric, bound to `octopus/eval-ladder` by evaluation rules:

- `octopus-answer-quality` — completeness/directness/sourcing (fills the E2 open-ended rung).
- `octopus-faithfulness` — are claims grounded in cited sources (principle #8).
- `octopus-context-relevance` — are cited sources on-topic.

They run alongside (not instead of) the deterministic scores. Receipt: all three fire on a
run and produce graded, reasoned scores.

**Kill/refine criterion:** the rubrics need calibration — faithfulness rubber-stamped 1.0
on a full run despite holding the source text; scales are unanchored; judges are fed the
whole `ResearchResult` blob. Tracked as GitHub issue #4. Until recalibrated, treat judge
dimensions as observe-only signal, not a gate.

### Provisioning — `langfuse-setup` + `src/eval/langfuse.manifest.ts` (`PROVEN`)
The connection, evaluators, rules, and ladder dataset above are **declared as code** in
`src/eval/langfuse.manifest.ts` and reconciled by the `packages/langfuse-setup` package
(see its README + Decision D13). Rebuild the whole eval substrate with:

```
npm run langfuse:setup       # docker up + provision (from scratch)
npm run langfuse:provision   # app resources only (running instance)
```

Receipt: `provision` against the live instance is idempotent — `0 created, 1 updated
(dataset re-upsert), 7 unchanged`.

### Infra (`PROVEN`)
Self-hosted Langfuse full stack (`docker/langfuse/compose.yaml`), pinned + hardened — see
Decision D15: ClickHouse pinned with the legacy analyzer forced off (Scores-page 500 fix),
and the LLM-connection SSRF whitelist host set (judge-provider unblock).

## Near-term gate (fixed set) — `OPEN` (not yet wired into CI)
Design (from the eval-system plan): hard-block on any invariant violation; deterministic
locked rungs require no-regression + ≥1 improvement over the K-run noise floor; judge /
null-ground-truth rungs observe-only until locked or the rubric is validated. The gate rule
itself is not yet implemented in CI.

## Follow-ups
- **#4** — recalibrate the judge rubrics (faithfulness teeth, anchored scales, stop feeding
  the full blob).
- **#5** — a SimpleQA-appropriate grader (the `exact-match` contains-check is too brittle).
- Wire the near-term gate into CI once more ground truth and N-run variance land.
