# Role · Synthesizer (Tier 2)

> Status: `HYPOTHESIS (H3)` — carried from v1.

## Summary
Writes the cited report from **Records + code-computed aggregations**. Prose is the model's; numbers and citations come from code (not model re-consolidation).

## Does / Does NOT
**Does**
- compose the final report/deliverable in the required output scope — TBD
- cite from Records; present code-computed counts as authoritative — TBD

**Does NOT**
- compute counts by hand (code-driven aggregation) — TBD
- introduce facts not in the Records — TBD

## Reports to / Directs
- **Reports to:** the Tier-2 loop (terminal step) — TBD
- **Directs:** none — TBD

## Inputs → Outputs
- **In:** `Records + aggregations + findings + outputScope` — TBD
- **Out:** `cited report(s)` — TBD

## Model class
`mid` (proposed, Reading A). `OPEN` pending the H5 model-class fork (A: class-per-tier · B: one capable model across all tiers) and D5 (`ACCEPTED-BET`, rests on unproven H1) — not decided.

## Judgment vs plumbing
- **Judgment:** narrative, structure, what to emphasize
- **Plumbing:** numbers from aggregations, citations from Records — code

## Tools
| Tool | Use | Invocation |
|---|---|---|
| (reads records/aggregations) | source material | code-provided |
| report writer | file the deliverable(s) | code / TBD |

## Failure modes & fail-loud
- cites a source not in Records / `sourceCount: 0` while citing (v1 receipt) → block, don't ship — TBD
- hand-counts instead of using aggregations → guard — TBD

## Validation & invariants
- **Acceptance:** TBD (every citation resolves to a fetched Record; counts match aggregations)
- **Invariants:** no citation without a Record; numbers equal code output — TBD

## Open questions
- multi-report output scope: one Synthesizer per report, or one composing several?
