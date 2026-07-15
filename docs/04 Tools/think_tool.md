# Tool · think_tool

> Status: impl `PROVEN`; value `OPEN`.

## Summary
A reflection scratchpad — the agent records what it found, whether it's authoritative, what's missing, whether it can stop.

## Invocation model
`agent-invoked`.

## Inputs → Outputs
- **In:** `{ reflection }`
- **Out:** acknowledged (no side effect beyond the trace)

## Used by
Any agent-driven role (Triager, Tier-1, Searcher, Supervisor).

## Backing
v1 `think.tool.ts`. The tool *runs* (`PROVEN` it exists and executes — carried from v1); its **value is `OPEN`** — see failure mode (reflection substituted for action).

## Failure modes & fail-loud
- **Reflection ≠ progress:** v1 receipt — the model reflected ("I need the roll-call pages") then *searched again* instead of fetching. Thinking can substitute for action. A trace where think-tool count climbs while fetch/aggregate stays flat is a signal to catch, not ignore.

## Open questions
- Keep it, or does structured planning belong in code (the Triager plan) rather than a free-text scratchpad?
- Cap/observe to prevent think-loops.
