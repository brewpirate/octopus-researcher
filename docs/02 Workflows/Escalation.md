# 02 · Escalation — the single home for escalation mechanics

> Status: `OPEN` — trigger precision + the exact handoff schema are unsettled. Load-bearing: D7's "cheap" premise rests on the handoff carrying forward.

**Principle (recoverability).** Triage is an initial guess with a safety net: a level that stalls **bumps up**, so a misroute is recoverable, not a silent dead-end. Triage biases *up* on uncertainty; escalation catches the residue.

## Matrix
| From | To | Trigger | Carries up |
|---|---|---|---|
| Tier 1 | Tier 2 | answer needs fetched/aggregated data a snippet can't give, or spans multiple sources | probe candidates + coverage, any Records, why-stalled |
| Tier 2 | Tier 3 | repeated no-progress (evidence floor) or the subject turns cross-source | + partial Records, aggregations, coverage, why-stalled |
| Tier 3 | — | none (top tier) | — |

## Handoff state
The higher tier **continues, not restarts** — it receives the carry-forward (`README.md` §Carry-forward): `{ coverage, Records, findings, why-stalled }` plus the triage probe candidates. Without this, escalation re-does work and "always triage" stops being cheap (D7).

## Terminal failure (no silent empty)
Tier 3 exhausted — or any unrecoverable stall — is **not** a failure to hide: synthesis emits an honest **"none / partial + coverage + why"** (the spine's no-silent-empty gate). Never silent, never fabricated.

## Open
- Trigger precision: what exactly counts as "no-progress" / "beyond this tier" vs normal iteration.
- Handoff schema: the concrete shape of what carries up.

## Cross-refs
`README.md` (spine + carry-forward), `07 Research Levels` (per-tier stop-criteria), `08 Decisions` D7.
