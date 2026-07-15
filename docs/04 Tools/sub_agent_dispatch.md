# Tool · sub_agent_dispatch

> Status: `HYPOTHESIS (H1)` — new; exists only if the Supervisor/capable-model pattern holds.

## Summary
Lets the Tier-3 Supervisor run a scoped sub-agent (often a Tier-1/2 researcher) for one sub-task and collect its result.

## Invocation model
`agent-invoked` — by a **capable** Supervisor only (a cheap orchestrator repeats v1's ignored-orchestrator failure).

## Inputs → Outputs
- **In:** `{ subTask, context }`
- **Out:** `{ result: Records/findings | explicit failure }`

## Used by
Tier-3 Supervisor.

## Backing
New. (v1 had orchestrator→searcher delegation via Mastra; the mechanism is known, the *capable-model* success is not — H1.)

## Failure modes & fail-loud
- Orchestration flailing (the cheap-model risk) — bound the fan-out/depth and trace-assert it.
- **Silent partial composition:** a sub-agent returns empty/partial and the Supervisor proceeds as if complete → every sub-task result must be used or explicitly dropped, never silently.

## Open questions
- Are sub-agents just Tier-1/2 researchers invoked as units, or bespoke?
- Depth/fan-out bounds; how the Supervisor itself is observed to avoid flailing.
- Validate H1 before building this.
