# 02 · Roles (staging/reference)

> Roles = responsibilities, not implementations (a role may be a model, a code function, or a tool). Model-class assignments are `PROPOSED`; the role set derives from v1 + the tiering bet (`HYPOTHESIS`).

| Role | Responsibility | Model class (proposed) | Judgment vs plumbing | In → Out |
|---|---|---|---|---|
| **Triager** | classify shape + probe findability; route; bias to escalate | capable, NOT cheap `OPEN` | Judgment: which tier. Plumbing: the findability probe (code) | question → {tier, plan, findability report} |
| **Tier-1 Researcher** | search → light fetch → cited summary | cheap OK | Judgment: is the answer found | question → cited summary |
| **Tier-2 Searcher** | drive search+fetch for one angle | mid | Judgment: which URLs worth fetching | angle → fetched records |
| **Tier-2 Analyzer** | extract facts from fetched pages | mid | Judgment: what's relevant; extraction is code | record → extracted facts |
| **Tier-2 Evaluator** | done/continue + next-angle advice (supervisor-in-code) | mid | Judgment: answered? next angle | findings+coverage → {done, advice} |
| **Tier-2 Synthesizer** | write cited report from records + aggregations | mid | Judgment: narrative; numbers/citations from code | records+aggregations → report |
| **Tier-3 Supervisor** | direct sub-agents on hard/multi-source problems | **high only** `HYPOTHESIS (H1)` | Judgment: decomposition, orchestration | question → orchestrated sub-tasks → answer |
| **Tier-3 Sub-agents** | scoped research units the supervisor dispatches | per-task | as above | sub-task → result |

**Cross-cutting rule (`PROVEN` lesson):** data-shaping (counts, dedup, aggregation) is **plumbing → code**, never left to the model to *choose* to invoke (`aggregate_records` called 0×). Model supplies judgment (which column/filter); code executes.

**Open:** a Tier-3 supervisor *agent* is viable only with a capable model (H1); with cheap models it repeats v1's ignored-orchestrator failure (99 Findings §4).
