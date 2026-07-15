# Role · Supervisor (Tier 3)

> Status: `HYPOTHESIS (H1)` — the pivot's foundation and **most unproven** role. Capable-model orchestration is unobserved; only cheap-model orchestration *failure* is proven. Viable ONLY with a high model class (a cheap supervisor repeats v1's ignored-orchestrator failure).

## Summary
A capable-model orchestrator for hard/multi-source subjects: decomposes the subject, dispatches sub-agents, and composes their results into the answer.

## Does / Does NOT
**Does**
- decompose a hard subject into scoped sub-tasks — TBD
- dispatch and coordinate sub-agents; compose results — TBD

**Does NOT**
- run on a cheap model — TBD
- micro-manage plumbing the code should own (aggregation, extraction) — TBD

## Reports to / Directs
- **Reports to:** Triager (routed here) / run controller — TBD
- **Directs:** Tier-3 **Sub-agents** (and may invoke Tier-1/2 as tools) — TBD

## Inputs → Outputs
- **In:** `Subject (+ outputScope, plan)` — TBD
- **Out:** `composed answer / report(s)` — TBD

## Model class
`high only`. Stable across the H5 fork — both readings put a **capable** model here — so this class claim is not at risk from that fork. Rests on D5 (`ACCEPTED-BET`): a cheap supervisor repeats v1's *proven* ignored-orchestrator failure (§4). Kill-criterion is H1 — if a capable model *also* fails to orchestrate, the whole tier collapses, not just its class.

## Judgment vs plumbing
- **Judgment:** decomposition, dispatch, when done
- **Plumbing:** aggregation, extraction, record-keeping stay code — TBD

## Tools
| Tool | Use | Invocation |
|---|---|---|
| sub-agent dispatch | run scoped research units | agent |
| (full tool set via sub-agents) | — | — |

## Failure modes & fail-loud
- orchestration flailing (the cheap-model risk) — must be caught by trace invariants, capped, and surfaced — TBD
- silent partial composition — TBD

## Validation & invariants
- **Acceptance:** the **H1 spike** — does a capable model actually decompose + orchestrate + compose on a hard subject (e.g. Kansas)? Measured, not assumed.
- **Invariants (trace):** every sub-task result is used or explicitly dropped; no silent hang; aggregations code-computed — TBD

## Open questions
- Does H1 even hold? (Validate before building this out.)
- Sub-agent interface: are they Tier-1/2 researchers, or bespoke?
- How is the supervisor itself bounded/observed to avoid v1's orchestrator flailing?
