# 02 · Workflow — Tier 2 (Structured Loop) orchestration

> Spec: `07 Research Levels/Tier 2 - Structured Loop.md`. Status: `HYPOTHESIS (H3)`. Flow only.

v1's loop shape, minus the cheap-model babysitting. Code-side supervisor (Evaluator) + code-gated aggregation.

```mermaid
flowchart TD
  IN([routed / escalated in + carry-forward]) --> P[plan]
  P --> SR[Searcher - web_search + fetch_url]
  SR --> AN[Analyzer - extraction into Records]
  AN --> AGG{count/enumeration + tables + not-aggregated?}
  AGG -->|yes| AR[aggregate_records - CODE-GATED]
  AGG -->|no| EV[Evaluator - coverage + next step]
  AR --> EV
  EV --> LOOP{done / no-progress / cap?}
  LOOP -->|iterate| SR
  LOOP -->|done| SYN[Synthesize - citation-integrity gate]
  LOOP -->|no-progress / cross-source| ESC([escalate - Escalation.md])
  SYN --> OUT([hand to synthesis])
```

- **Gates:** aggregate code-gate (marquee fix — model supplies key/filter, code runs it); citation-integrity at synthesis; fetch:search ratio trace-asserted.
- **Escalate:** non-convergence / cross-source → `Escalation.md`.
- **Empty:** exhausted loop → honest negative (spine).
