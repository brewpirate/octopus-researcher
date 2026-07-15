# 05 · Data Flows (staging/reference)

> v1 flow is `PROVEN` (what actually runs). v2 flow is `PROPOSED` (`HYPOTHESIS`).

## v1 (as-built) — `PROVEN`
```mermaid
flowchart TD
  Q[Question] --> P[plan: mint runId]
  P --> L{dountil loop}
  L --> S[Searcher: web_search + fetch_url]
  S --> A[Analyzer: extract from fetched pages]
  A --> R[(run-progress: Records + coverage)]
  S --> E[Evaluator: done? advice]
  E -->|continue| L
  E -->|done / cap| SY[Synthesizer]
  R --> SY
  SY --> REP[cited report]
```
Provenance, and the observed gaps:
- *Intended:* citations/counts from **Records** (code-captured); report body from Synthesizer.
- *Observed gap (`PROVEN`):* model answered from search **snippets** → cited unfetched URLs (`sourceCount: 0`); and `aggregate_records` never ran → counts absent.

## v2 (proposed) — `HYPOTHESIS`
```mermaid
flowchart TD
  Q[Question] --> T[Triage: classify shape + findability PROBE]
  T -->|simple| T1[Tier 1: search -> fetch -> summarize]
  T -->|structured| T2[Tier 2: loop + code-gated aggregate]
  T -->|hard| T3[Tier 3: capable supervisor + sub-agents]
  T1 -. stall .-> T2
  T2 -. stall .-> T3
  T1 --> REC[(Records: fetched + extracted)]
  T2 --> REC
  T3 --> REC
  REC --> AGG[code aggregation]
  AGG --> SYN[synthesis: numbers from code, prose from model]
  SYN --> REP[cited report]
```
Invariants (proposed):
- Extraction runs on **every** fetch (code).
- Aggregation is **code-driven** (model supplies key/filter).
- Citations only from **fetched + read** Records, never snippets.
