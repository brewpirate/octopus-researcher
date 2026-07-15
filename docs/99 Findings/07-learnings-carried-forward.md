# 07 · Learnings Carried Forward (staging/reference)

> Narrative companion to `code-inventory.md`. Receipts-backed.

## What worked (KEEP)
- **Retrieval + extraction:** CF-solve, #46 table extraction (41-row roll-call), multi-provider search, deterministic aggregate logic. `PROVEN`.
- **The code-enforced loop primitive:** `onIterationComplete` hard-stop fired cleanly (#83) — the *mechanism* works even though the *policy* (per-pass budgets) was wrong.
- **Log + DuckDB + `investigate-run`** as debugging — concept held; superseded by Langfuse.

## What to drop (SHED)
- **One-size-fits-all pipeline** — the root failure.
- **Cheap-model babysitting** — quotas, hard-stops, corroboration mandates, aggregate MUSTs — didn't rescue weak models (they still over-searched, never aggregated, answered from snippets).
- **Mastra Studio + agent persistence/versioning** — the stale-snapshot fiasco.
- **Per-agent (per-pass) budgets** (my #83 follow-up) — regression: 4×'d searches, no gain.

## Still unresolved (OPEN — carry as risks)
- **Triage accuracy + findability probe** (H2) — nobody got findability right this session.
- **Aggregation invocation** — must be code-driven (`aggregate_records` 0 calls).
- **Citation integrity** — model cites unfetched snippet URLs (`sourceCount: 0`).
- **Capable-model orchestration** (H1) — UNPROVEN; the pivot's foundation.
- **Source-limited vs logic-limited** — some questions may lack fetchable sources; but verify per-question (the "wall" was a triage miss once, not a real wall).

## Meta-lesson
Neither docs nor code review caught the failures — **only running did.** Keep the hypotheses ledger; spike bets before they calcify into decisions.
