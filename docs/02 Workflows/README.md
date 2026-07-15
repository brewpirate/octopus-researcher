# 02 · Workflows — Map

**Purpose.** The control flow that integrates triage, the research levels, escalation, and the gates — where the decisions become an executable shape. This is also where the still-`OPEN` mechanics live: escalation trigger/handoff, the `aggregate_records` code-gate, and fetch-verification.

> Status: `HYPOTHESIS` — integrates unproven tiers (H1/H3); the escalation + gate mechanics below are `OPEN`. Do not treat the diagram as decided flow.

## End-to-end control flow
Always triage → route by level → escalate on stall → synthesize per output scope (decisions D7, and the two axes in `07 Research Levels`).

```mermaid
flowchart TD
  SUBJ([Subject: question / idea / topic]) --> TRI[Triage: classify shape + breadth, findability PROBE]
  TRI --> R{route by level}
  R -->|simple| T1[Tier 1 - thin]
  R -->|structured| T2[Tier 2 - evaluator loop]
  R -->|hard| T3[Tier 3 - supervised]
  T1 -->|answered| SYN[Synthesize per output scope + coverage]
  T1 -->|stall / insufficient| T2
  T2 -->|done| SYN
  T2 -->|no-progress / cross-source| T3
  T3 -->|done OR exhausted| SYN
  SYN --> OUT([answer or reports, or honest none/partial + coverage])
```

## Carry-forward state (what flows between hops)
The load-bearing plumbing (D7's condition — without it, "always triage" costs ~2× on the fast path):
- **Triage → tier:** `{ level, outputScope, plan, probe candidates + coverage }` — the routed tier **reuses** the probe's searches/URLs, never re-searches them.
- **Across escalation:** `{ coverage, Records, findings, why-stalled }` carry up so the higher tier continues, not restarts.
- **Into synthesis:** `{ Records, aggregations, findings, coverage }` — including the **empty/negative case** (no/partial answer + why); synthesis must not assume findings exist.

## Gates / checkpoints (fail-loud, trace-asserted — #7/#8)
Each is an invariant the trace must satisfy; a miss fails loud, never silent.
- **Fetch-verification (material claims):** a material claim cited from a *snippet* without a fetch → mark `unverified` / block. (Tier 1+) — the two-sided snippet balance, not blanket suppression.
- **Aggregate code-gate:** count/enumeration subject + tabular Records present + not-yet-aggregated → **code** runs `aggregate_records` (model supplies key/filter). (Tier 2+) — the marquee v1 fix.
- **Citation-integrity:** no citation without a fetched Record; `sourceCount` matches cited sources. (synthesis)
- **No silent empty (#8):** an exhausted or partial search is a *first-class deliverable* — honest "None identified / partial + coverage + why", never a hidden failure or a fabricated answer. (No-answer-found is a valid outcome — a `MUST` invariant per #8, **not** a receipt; the Kansas run is the *unrun* H1 target that will exercise it.)

## Effort flows (one per tier — the orchestration)
- `Tier 1.md` — thin, single-agent.
- `Tier 2.md` — evaluator loop + code-gated aggregate.
- `Tier 3.md` — supervisor + bounded sub-agents.
- `Escalation.md` — how a tier bumps up (single home for escalation mechanics).

## Cross-cutting sub-flows
| Flow | Owns | Status |
|---|---|---|
| **Triage** | classify + probe + emit carry-forward | → `03 Roles/Triager.md`; probe depth `OPEN` |
| **Escalation** | trigger + handoff + terminal failure | **home: `Escalation.md`** (built; mechanics `OPEN`) |
| **Decomposition** | subject → sub-units (idea→angles, topic→sub-topics); each re-enters triage | `OPEN` — owner planner vs Supervisor |
| **Aggregate code-gate** | when/where it fires; who supplies key/filter | `OPEN` — marquee fix |
| **Fetch-verification** | material-claim rule; snippet→unverified | `OPEN` |
| **Output-scope production** | single summary vs multiple reports (planner? N synthesis passes?) + the **negative/partial deliverable** shape | `OPEN` |

## Cross-refs
`03 Roles`, `04 Tools`, `07 Research Levels`, `08 Decisions` (D7), `09 Hypotheses` (H1/H2/H3).
