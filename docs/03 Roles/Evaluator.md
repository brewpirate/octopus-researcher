# Role · Evaluator (Tier 2)

> Status: `HYPOTHESIS (H3)` — carried from v1; it is the **code-side supervisor** of the Tier-2 loop (decide done/continue + advise), not an agent orchestrator.

## Summary
Between passes, judges whether the subject is answered and, if not, emits the next-angle advice that steers the next pass. The loop's decision point.

## Does / Does NOT
**Does**
- judge done / continue for the loop — TBD
- produce concrete next-angle **advice** (the "help" injected into the next pass) — TBD

**Does NOT**
- search/fetch/extract — TBD
- itself orchestrate agents (that's the Tier-3 Supervisor) — TBD

## Reports to / Directs
- **Reports to:** the Tier-2 loop controller — TBD
- **Directs:** steers the next Searcher pass via advice — TBD

## Inputs → Outputs
- **In:** `findings + coverage + records (+ why last pass stopped)` — TBD
- **Out:** `{ done, stopReason, advice }` — TBD

## Model class
`mid` (proposed, Reading A). `OPEN` pending the H5 model-class fork (A: class-per-tier · B: one capable model across all tiers) and D5 (`ACCEPTED-BET`, rests on unproven H1) — not decided.

## Judgment vs plumbing
- **Judgment:** answered? what's the next angle?
- **Plumbing:** the stop/continue decision rule around its verdict (pure, testable) — TBD

## Tools
| Tool | Use | Invocation |
|---|---|---|
| (reads records/coverage) | assess progress | code-provided context |

## Failure modes & fail-loud
- declares done while a material claim is uncorroborated → surface, don't pass — TBD
- advice repeats covered ground (v1 receipt) → guard — TBD

## Validation & invariants
- **Acceptance:** TBD (correctly continues on unanswered, stops on answered)
- **Invariants:** never "done" with an open material claim unflagged; advice is novel vs coverage — TBD

## Open questions
- should it be aware of *why* a pass stopped (budget vs natural) to advise better?
- does it also drive the code-gated aggregation trigger?
