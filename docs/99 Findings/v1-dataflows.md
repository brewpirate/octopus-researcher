# 99 · Findings — v1 Data Flows (how it actually worked)

> `PROVEN` — reconstructed from the v1 code (`src/mastra/*`) and observed runs this session. Complements `05-data-flows.md` (which holds the summary + the proposed v2). File refs are cited per diagram.

## 1. Top-level control — the workflow
`research.workflow.ts`: a native Mastra workflow owns control. `plan → dountil(research → evaluate) → synthesize`.

```mermaid
flowchart TD
  Q([Question]) --> PLAN[plan: mint researchRunId, acquire run slot, assign search provider]
  PLAN --> LOOP{"dountil: done OR iteration reaches cap 4"}
  LOOP -->|iterate| RESEARCH[research: one Searcher pass]
  RESEARCH --> EVAL[evaluate: Evaluator verdict + decideNextStep]
  EVAL -->|not done| LOOP
  EVAL -->|done or cap| SYNTH[synthesize: assessGaps + Synthesizer]
  SYNTH --> REPORT([final_report.md filed to output/])
```

## 2. Inside one research pass — Searcher + Analyzer
`searcher.agent.ts` + `run.ts` (`searcherPassOptions`). Each pass runs on a FRESH memory thread (`runId-pass-N`); the Searcher delegates reading to the Analyzer; every tool call passes the quota hook.

```mermaid
sequenceDiagram
  participant WF as research step
  participant S as Searcher
  participant H as quota hook (beforeToolCall)
  participant A as Analyzer
  participant R as run-progress
  WF->>S: generate(query + advice + coverage)
  Note over S: fresh thread, maxSteps 10, onIterationComplete hard-stop
  S->>H: web_search / fetch_url
  H-->>S: veto if over budget or anti-loop
  S->>R: fetch_url records a ResultRecord (extracted markdown)
  S->>A: delegate(filename + source URL + what to extract)
  A-->>S: URL-cited findings
  S-->>WF: consolidated findings (finalText)
```

Observed — two-sided (`PROVEN`): `web_search` snippets are the fast-path **asset** when the answer is in them (Silvan: 1 search / 0 fetch / *correct*, `sourceCount:0` was cosmetic) — but the same snippet-reliance **fails** when the answer needs fetched data (Kansas: ~20 searches / 2 fetches, no answer), and `aggregate_records` was never called. The fix is fetch-verification for *material claims*, not snippet suppression (see `04 Tools/web_search.md`).

## 3. Fetch pipeline — tiers + extraction
`lib/fetch.ts` + `lib/browser-fetch.ts` (FlareSolverr) + `lib/html-to-markdown.ts` (#46). `PROVEN`: SB355 roll-call → tier-1 403 → tier-2 `ok`, 5775-char markdown incl. a 41-row table.

```mermaid
flowchart TD
  U[fetch_url] --> T1[tier-1: HTTP GET]
  T1 -->|Cloudflare challenge or 403| T2[tier-2: FlareSolverr solve]
  T1 -->|PDF magic bytes| PDF[unpdf to text]
  T1 -->|ok HTML| X[extract: html-to-markdown, data tables to GFM]
  T2 --> X
  PDF --> X
  X --> C[classify outcome: ok / thin-content / block-interstitial]
  X --> REC[(Record: url, title, markdown)]
```

## 4. State & storage — where things lived
`storage/*`. Note the split: research *state* is in-memory (lost on restart); Mastra platform state is persisted — and **agent versions persisted to `app.db` are what served the stale Studio snapshot**.

```mermaid
flowchart LR
  subgraph MEM[in-memory - lost on restart]
    RP[run-progress: Records, coverage, aggregations]
    QU[quota: counts + anti-loop signature]
    RQ[research-queue: single-run mutex]
  end
  subgraph DISK[persisted under dataHome]
    LSQL[(LibSQL memory: per-tier threads)]
    AFS[(AgentFS workspace: fetched pages)]
    APP[(app.db: workflow snapshots + agent versions)]
    DDB[(DuckDB: observability traces/metrics)]
  end
```

## 5. Guardrails — how v1 tried to bound the model
The code-enforced bounds. Lesson (`PROVEN`): these *bounded* the run but did **not** make the cheap model behave — it over-searched and never aggregated *with* all of these in place.

```mermaid
flowchart TD
  subgraph perrun[per run]
    RI[maxResearchIterations 4 - dountil cap]
  end
  subgraph perpass[per Searcher pass]
    MS[maxSearcherSteps 10 - hard step cap]
    HS[onIterationComplete - hard-stop when primary tool spent, issue 83]
    DC[onDelegationStart - analyzer delegation cap]
  end
  subgraph pertool[every tool call]
    QV[beforeToolCall veto - per-tool budget + anti-loop]
  end
```

## 6. Report provenance — where the numbers and citations come from
`run.ts` (`buildSynthesizePrompt`) + `lib/reports.ts`. Intended: citations/counts from code-captured Records + code-computed aggregations; findings text only steers prose.

```mermaid
flowchart TD
  REC[(ResultRecords - code-captured)] --> AGG[aggregations - code-computed]
  REC --> CIT[citations - URL list]
  FIND[findings text - model narrative] --> SYN[Synthesizer.generate]
  AGG --> SYN
  CIT --> SYN
  SYN --> RPT([final_report.md + front matter])
```

Observed gap (`PROVEN`): because the model answered from snippets and skipped `aggregate_records`, reports came back `completeness: partial` / `sourceCount: 0` while still *citing* snippet URLs it never fetched — the provenance chain was bypassed, not broken.
