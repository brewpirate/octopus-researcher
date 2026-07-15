# 04 · Tools — Map

**Purpose.** The tools available to roles, and — the load-bearing axis — **how each is invoked**. The v1 lesson (`PROVEN`): data-shaping left to the model's discretion doesn't happen (`aggregate_records` was a MUST in the prompt *and* available — called **0 times**). So invocation model, not the tool list, is the design work here. The *implementations* mostly carry over from v1 (see `99 Findings/code-inventory.md`).

## Organizing principle — invocation model
- **Agent-invoked** — genuine judgment; the model chooses (what to search, what to fetch).
- **Code-driven** — mechanical/plumbing; runs automatically, not the model's choice (extraction on every fetch).
- **Code-gated** — *code* decides WHEN it fires and the model can't skip it; the model only supplies parameters that need judgment (`aggregate_records`: model gives keyColumn/filter, code runs the dedup).

> **Rule.** Data-shaping (counts, dedup, aggregation) and mechanical steps (extraction) are **code-driven or code-gated, never agent-optional**; judgment about *what to gather* stays agent-invoked. The **diagnosis is `PROVEN`** (agent-optional data-shaping doesn't happen — `aggregate_records` 0 calls, §4); the **remedy is `ACCEPTED-BET`** — code-gating is the fix, but *where/when the gate fires* is `OPEN` (see inventory + `aggregate_records.md`). Kill-criterion: a code-gated aggregate that still misses on a real run.

## Inventory
| Tool | Purpose | Backing (v1) | Invocation (proposed) | Status |
|---|---|---|---|---|
| `web_search` | find sources | `lib/search` + providers | agent | impl `PROVEN` |
| `fetch_url` | download page (tiered + CF-solve, PDF) | `lib/fetch` + `browser-fetch`, `unpdf` | agent (fetch); code (extraction after) | impl `PROVEN` |
| `extraction` | page → GFM / Records | `lib/html-to-markdown` (#46) | **code-driven** (auto on every fetch) | impl `PROVEN` |
| `aggregate_records` | exact dedup / count over Records | `lib/aggregate-records` | **code-gated** (model: key+filter; code: run) | impl `PROVEN`; invocation `OPEN` |
| `think_tool` | reflection scratchpad | v1 | agent | impl `PROVEN` |
| `findability_probe` | test source reachability (Triager) | new (search ± sample fetch) | **code-driven** | `HYPOTHESIS (H2)` |
| `sub_agent_dispatch` | Tier-3 Supervisor runs sub-agents | new | agent (Supervisor) | `HYPOTHESIS (H1)` |

## Role / tier × tool (proposed)
| Role | Tools |
|---|---|
| Triager | `findability_probe` (`web_search` ± sample `fetch_url`) |
| Tier-1 Researcher | `web_search`, `fetch_url` (+ auto extraction) |
| Searcher (T2) | `web_search`, `fetch_url` (+ auto extraction), analyzer delegation |
| Analyzer (T2) | `extraction` (code), workspace read |
| Evaluator (T2) | reads Records/coverage (no external tools) |
| Synthesizer (T2) | reads Records + aggregations, report writer; `aggregate_records` code-gated |
| Supervisor (T3) | `sub_agent_dispatch` (+ full set via sub-agents) |

## Open questions
- Per-tool: lock the invocation model (agent / code-driven / code-gated).
- Where exactly the `aggregate_records` code-gate fires (Evaluator-triggered? synthesize-time?).
- `findability_probe` depth (URL sighting vs sample fetch) vs cost.
- Are tools shared across tiers by one registry, or scoped per tier?
