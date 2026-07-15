# Role · Sub-agent (Tier 3)

> Status: `HYPOTHESIS (H1)` — exists only if the Supervisor pattern (H1) holds.

## Summary
A scoped research unit the Tier-3 Supervisor dispatches for one sub-task. Likely *is* a Tier-1 or Tier-2 researcher invoked as a unit, rather than a bespoke role — TBD.

## Does / Does NOT
**Does**
- execute one scoped sub-task and return a result to the Supervisor — TBD

**Does NOT**
- decide the overall decomposition (Supervisor does) — TBD
- persist beyond its sub-task — TBD

## Reports to / Directs
- **Reports to:** Tier-3 Supervisor — TBD
- **Directs:** none (leaf), unless it is itself a Tier-2 unit that directs an Analyzer — TBD

## Inputs → Outputs
- **In:** `scoped sub-task (+ context)` — TBD
- **Out:** `sub-task result (records/findings)` — TBD

## Model class
`per-task` — inherits the tier it maps to, so `OPEN` under the same H5 fork / D5 as those tiers.

## Judgment vs plumbing
- **Judgment:** scoped to its sub-task
- **Plumbing:** same code-driven data layer as other tiers — TBD

## Tools
| Tool | Use | Invocation |
|---|---|---|
| (inherits the mapped tier's tools) | — | — |

## Failure modes & fail-loud
- returns partial/empty without signaling → must fail loud to the Supervisor — TBD

## Validation & invariants
- **Acceptance:** TBD (returns a usable result or an explicit failure)
- **Invariants:** never a silent empty return — TBD

## Open questions
- Is this a distinct role at all, or just "a researcher invoked by the Supervisor"?
