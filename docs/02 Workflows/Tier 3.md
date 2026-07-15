# 02 · Workflow — Tier 3 (Supervised) orchestration

> Spec: `07 Research Levels/Tier 3 - Supervised.md`. Status: `HYPOTHESIS (H1)` — most unproven; validate H1 before building. Flow only.

Capable Supervisor decomposes, dispatches bounded sub-agents, composes. Sub-units re-enter the pipeline (recursive triage → tier).

```mermaid
flowchart TD
  IN([routed / escalated in + carry-forward]) --> SUP[Supervisor - capable]
  SUP --> DEC[decompose - owner planner or Supervisor, OPEN fork]
  DEC --> DISP[dispatch sub-agents - bounded fan-out and depth]
  DISP --> U[sub-unit - re-enters triage to tier]
  U --> COL[collect - every result used or dropped]
  COL --> C{covered within bounds?}
  C -->|gaps| DEC
  C -->|done or exhausted| COMP[compose]
  COMP --> OUT([hand to synthesis])
```

- **Bounded + observed:** fan-out/depth caps + trace assertions (no silent flailing).
- **Decomposition owner:** planner vs Supervisor is an open fork (see the decomposition sub-flow in `README.md`).
- **No escalate out** (top tier); exhausted → honest negative (spine no-silent-empty).
