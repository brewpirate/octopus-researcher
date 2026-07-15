# Role · <Name>

> Status: `OPEN | HYPOTHESIS(Hn) | PROVEN` — one line on maturity / which bet it rests on.

## Summary
One line: what the role is and its essence.

## Does / Does NOT
**Does**
- core responsibilities

**Does NOT**
- explicit non-goals / scope boundaries (what to route or delegate elsewhere)

## Reports to / Directs
- **Reports to:** who invokes / owns it
- **Directs:** who it hands to or manages; the escalation relationship

## Inputs → Outputs
- **In:** `contract in`
- **Out:** `contract out`

## Model class
`cheap | mid | high | OPEN` — why (ties to model-class-per-tier).

## Judgment vs plumbing
- **Judgment (model):** the calls that genuinely need a mind
- **Plumbing (code):** the deterministic parts — must be code, not model-chosen

## Tools
| Tool | Use | Invocation (agent / code-driven / code-gated) |
|---|---|---|
| tool | use | invocation |

## Failure modes & fail-loud
- how it can fail, and how it surfaces that failure **loudly** — no silent failures (#7/#8)

## Validation & invariants
- **Acceptance:** how we measure it behaves — behavioral / trace-level, not unit-only
- **Invariants (trace-assertable):** properties that must hold on *any* path (#8)

## Open questions
- role-specific TBD
