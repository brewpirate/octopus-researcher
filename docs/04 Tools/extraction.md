# Tool · extraction

> Status: impl `PROVEN`.

## Summary
Turn a fetched page into clean Markdown + structured Records, preserving data tables (roll-calls, spec tables) that plain Readability drops.

## Invocation model
**`code-driven`** — runs automatically on every fetch. NOT a model tool; the model never chooses whether to extract.

## Inputs → Outputs
- **In:** `raw HTML/PDF + url`
- **Out:** `{ markdown, dataTables (GFM), readabilitySucceeded }` → feeds the Record

## Used by
Every fetch path (Tier-1, Searcher, sub-agents); consumed by Analyzer for fact extraction.

## Backing
`lib/html-to-markdown.ts` (#46: data-table pull-out → GFM before Readability). `PROVEN` — real SB355 page → **41-row** table with names, party, Yea/Nay.

## Failure modes & fail-loud
- Readability drops the answer table (its default behavior on structured pages) — the #46 pass exists to prevent this; if a data table is present but not extracted, that must surface (thin-extraction flag), not pass as "ok".
- Attribute-encoded cells extract empty — surfaced, not silently blank.

## Open questions
- LLM-`extract` escalation rung for pages that defeat the deterministic pass (#46 rung 2)?
