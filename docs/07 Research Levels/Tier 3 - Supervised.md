# Research Level · Tier 3 — Supervised

> Status: `HYPOTHESIS (H1)` — the pivot's foundation and **most unproven**. Capable-model orchestration is unobserved (only cheap-model *failure* is proven). Validate H1 before building this out.

## Intent
A capable-model **Supervisor** decomposes a hard/broad subject, dispatches **sub-agents**, and composes their results — for multi-source aggregation, enumeration, hard logic, or broad subjects yielding multiple reports.

## Routes here when
Cross-source aggregation / enumeration / hard reasoning; or a broad **topic** whose output scope is *multiple in-depth reports*; or escalation from Tier 2.

## Model class
**`high` only.** Stable across the H5 fork — both readings put a **capable** model here. Rests on D5 (`ACCEPTED-BET`): a cheap supervisor repeats v1's *proven* ignored-orchestrator failure (§4) — the reason v1 replaced its in-agent orchestrator with a code-owned workflow. Kill-criterion is H1 (if a capable model *also* fails to orchestrate, the tier collapses).

## Control flow
→ orchestration in `02 Workflows/Tier 3.md` (decompose → dispatch → compose, bounded).

## Roles (→ `03 Roles`)
Supervisor, Sub-agents (likely Tier-1/2 researchers invoked as units).

## Tools (→ `04 Tools`)
`sub_agent_dispatch` (+ the full tool set via sub-agents). Data-shaping stays code-driven.

## Stop criteria
Supervisor judgment that the subject is answered — within the fan-out/depth bounds.

## Escalation
→ `02 Workflows/Escalation.md` (top tier: no escalate-out; exhausted → honest negative via the spine gate).

## Output scopes supported
Up to **multiple in-depth reports** on a subject.

## Cost / latency
High.

## Failure modes & fail-loud
- **Orchestration flailing** (the cheap-model risk) — bounded + trace-asserted, not silent.
- **Silent partial composition** — every sub-task result is used or explicitly dropped.

## Open questions
- **Does H1 hold?** Validate (capable model actually decomposes + orchestrates + composes) before building.
- Sub-agent interface: Tier-1/2 units, or bespoke?
- How the Supervisor itself is bounded/observed to avoid v1's flailing.
