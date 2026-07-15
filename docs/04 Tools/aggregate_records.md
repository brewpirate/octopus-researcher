# Tool · aggregate_records

> Status: impl `PROVEN`; **invocation `OPEN`** — the central lesson lives here.

## Summary
Compute an EXACT distinct count / dedup across the data tables in the run's Records (e.g. unique Republican Yea-voters across N roll-calls).

## Invocation model
**`code-gated`** — the model supplies judgment (which `keyColumn`, which filters); **code decides when it fires and the model cannot skip it.** This is the direct fix for the v1 failure.

## Inputs → Outputs
- **In:** `{ keyColumn, filters[] }` (+ the run's Records, code-provided)
- **Out:** `{ count, values[], sourceUrls[] }` (authoritative, cited)

## Used by
Tier-2 (Synthesizer/Evaluator-gated), Tier-3. Any count/enumeration subject.

## Backing
`lib/aggregate-records.ts` — deterministic dedup over GFM tables. Logic `PROVEN` at the **unit level** (a deterministic layer where unit tests suffice, principle #7); behavioral proof is the **invocation `OPEN`** above, not this logic.

## Failure modes & fail-loud
- **Never invoked (the v1 receipt):** available + a prompt MUST, still called **0 times** → the model estimates/omits. This is *why* it must be code-gated, not agent-optional.
- Column mismatch → fail loud: return the available columns, don't silently produce nothing.
- No Records yet → say so, don't return a fake count.

## Open questions
- **Where the gate fires:** Evaluator detects "count-shaped + tables present + not-yet-aggregated" → triggers? Or synthesize-time?
- Who supplies key/filter — Evaluator, Synthesizer, or a dedicated step?
