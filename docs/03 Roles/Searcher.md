# Role · Searcher (Tier 2)

> Status: `HYPOTHESIS (H3)` — carried from v1; must be re-evaluated without the cheap-model babysitting (quotas/hard-stops) that didn't work.

## Summary
Drives search + fetch for one research angle within the Tier-2 loop; hands fetched pages to the Analyzer. (v1 receipt: tended to over-search and under-fetch — a core problem to design against.)

## Does / Does NOT
**Does**
- search for and fetch the sources for one assigned angle — TBD
- hand fetched pages to the Analyzer for extraction — TBD

**Does NOT**
- read/extract pages itself (Analyzer does) — TBD
- decide done/continue (Evaluator does) — TBD

## Reports to / Directs
- **Reports to:** Tier-2 loop / Evaluator (receives the angle) — TBD
- **Directs:** delegates reading to Analyzer — TBD

## Inputs → Outputs
- **In:** `angle (+ coverage so far)` — TBD
- **Out:** `fetched records + consolidated findings` — TBD

## Model class
`mid` (proposed, Reading A). `OPEN` pending the H5 model-class fork (A: class-per-tier · B: one capable model across all tiers) and D5 (`ACCEPTED-BET`, rests on unproven H1) — not decided.

## Judgment vs plumbing
- **Judgment:** which results are worth fetching
- **Plumbing:** the search/fetch calls; extraction is the Analyzer/code — TBD

## Tools
| Tool | Use | Invocation |
|---|---|---|
| `web_search` | find sources for the angle | agent |
| `fetch_url` | download pages | agent |
| analyzer delegation | extract from fetched pages | agent |

## Failure modes & fail-loud
- over-search / under-fetch (v1 receipt: 20–40 searches : ~2 fetches) — must be caught by a trace invariant, not left silent — TBD

## Validation & invariants
- **Acceptance:** TBD (fetch:search ratio sane; fetches the URLs it surfaces)
- **Invariants:** a surfaced authoritative URL is fetched, not just searched around — TBD

## Open questions
- how to counter the search-over-fetch bias structurally (not by prompt)?
