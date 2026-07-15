# Role · Analyzer (Tier 2)

> Status: `HYPOTHESIS (H3)` — carried from v1.

## Summary
Extracts structured facts from fetched pages and records them (the citation/count source). Extraction itself is a code step (#46 table extraction — `PROVEN`); the Analyzer supplies judgment about relevance.

## Does / Does NOT
**Does**
- turn fetched pages into structured **Records** (`{url, title, extractedData}`) — TBD
- flag what's relevant to the angle — TBD

**Does NOT**
- search or fetch (Searcher does) — TBD
- compute aggregates/counts by hand (that's code-driven `aggregate_records`) — TBD

## Reports to / Directs
- **Reports to:** Searcher (delegated to) — TBD
- **Directs:** none — TBD

## Inputs → Outputs
- **In:** `fetched page (filename/handle) + source URL + what to extract` — TBD
- **Out:** `Record(s) + extracted facts, URL-cited` — TBD

## Model class
`mid` (proposed, Reading A). `OPEN` pending the H5 model-class fork (A: class-per-tier · B: one capable model across all tiers) and D5 (`ACCEPTED-BET`, rests on unproven H1) — not decided.

## Judgment vs plumbing
- **Judgment:** what in the page answers the ask
- **Plumbing:** extraction (`html-to-markdown` #46), record capture — code, `PROVEN`

## Tools
| Tool | Use | Invocation |
|---|---|---|
| extraction | page → GFM/records | code-driven |
| workspace read | read the fetched file | agent / TBD |

## Failure modes & fail-loud
- extraction returns thin/empty but proceeds silently → must fail loud — TBD
- reads fabricated/wrong file (v1 receipt) → guard — TBD

## Validation & invariants
- **Acceptance:** TBD (extracted data present when the page had it)
- **Invariants:** a Record's `extractedData` traces to real page content; empty extraction is surfaced — TBD

## Open questions
- LLM-`extract` escalation rung for pages that defeat deterministic extraction?
