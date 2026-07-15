# Role · Tier-1 Researcher

> Status: `HYPOTHESIS (H3)` — the simple/fast path; a v1 receipt exists (Silvan: 1 search, correct) but the tier model is unproven.

## Summary
The basic path: web_search → light fetch → cited summary. Answers factoids and snippet-answerable subjects fast and cheap; escalates when the answer isn't there.

## Does / Does NOT
**Does**
- search, optionally fetch the top authoritative source, return a cited summary
- escalate to Tier 2/3 when the subject isn't snippet/single-source answerable

**Does NOT**
- multi-source aggregation, enumeration, or deep synthesis (that's T2/T3)
- cite a source it did not fetch/read (citation-integrity rule) — TBD enforce

## Reports to / Directs
- **Reports to:** Triager (routed here) — TBD
- **Directs:** none; escalates upward on stall — TBD

## Inputs → Outputs
- **In:** `Subject (+ outputScope)` — TBD
- **Out:** `cited summary | escalation signal` — TBD

## Model class
`cheap` (proposed, Reading A). Cheap's only *positive* receipt is Silvan (1 search, correct) — a single snippet-answerable case; cheap-model *success* in general is unproven (§4 proves cheap-model *failure* on hard Qs). `OPEN` pending the H5 fork and D5 (`ACCEPTED-BET`, unproven H1) — do not treat cheap as decided.

## Judgment vs plumbing
- **Judgment:** is the answer found / is this beyond Tier 1?
- **Plumbing:** search, fetch, citation capture — TBD

## Tools
| Tool | Use | Invocation |
|---|---|---|
| `web_search` | find the answer/source | agent |
| `fetch_url` | read the authoritative source | agent / code-gated — TBD |

## Failure modes & fail-loud
- answers from a snippet without fetching → **silent** citation gap; must escalate/flag instead — TBD
- fails to recognize it's out of depth → should escalate loudly — TBD

## Validation & invariants
- **Acceptance:** TBD (behavioral — cited URLs actually fetched; escalates when it can't answer)
- **Invariants:** every citation was fetched; a stall escalates, never silently returns empty — TBD

## Open questions
- fetch always, or only when snippet is insufficient?
- how does it decide "beyond me" → escalate?
