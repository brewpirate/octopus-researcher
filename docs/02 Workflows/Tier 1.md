# 02 · Workflow — Tier 1 (Basic) orchestration

> Spec: `07 Research Levels/Tier 1 - Basic.md`. Status: `HYPOTHESIS (H3)`. This doc is the flow only.

Thin, single-agent, no loop. Reuses the triage probe's candidates (never re-searches — D7).

```mermaid
flowchart TD
  IN([routed from triage + probe carry-forward]) --> R[Tier-1 Researcher]
  R --> S[web_search - reuse probe candidates]
  S --> A{answer in reach?}
  A -->|snippet, material claim| F[fetch_url - verify]
  A -->|non-material| SUM[summarize]
  F --> SUM
  SUM --> D{verified answer?}
  D -->|yes| OUT([hand to synthesis])
  D -->|no / out of depth| ESC([escalate - Escalation.md])
```

- **Gate:** fetch-verification for material claims (spine). No aggregate, no analyzer.
- **Escalate:** unverified / out-of-depth → `Escalation.md` (carries coverage + candidates).
- **Empty:** no answer found → honest negative (spine no-silent-empty).
