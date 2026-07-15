# 04 · Research Levels (staging/reference)

> Tier specs are `HYPOTHESIS` until a run validates routing-by-complexity (H3) and capable-model orchestration (H1). Keep Tiers 1 & 3 SIMPLE — capability replaces scaffolding.

## The idea
One-size-fits-all (v1) → route each question to the cheapest level that can answer it; **escalate** when a level stalls.

| | **Tier 1 — Basic** | **Tier 2 — Structured loop** | **Tier 3 — Supervised** |
|---|---|---|---|
| Trigger | factoid / snippet-answerable | multi-step, single-domain, needs fetch+extract | multi-source aggregation / enumeration / hard logic |
| Model class | cheap OK | mid | **high only** (H1) |
| Control flow | search → light fetch → summarize → stop | plan → loop(research→evaluate) → synthesize | supervisor decomposes → dispatches sub-agents → composes |
| Tools | search, fetch, summarize | + extraction (auto), aggregate (code-gated), analyzer | full + sub-agent dispatch |
| Stop | answer found / evaluator-satisfied | evaluator-done / no-progress / cap | supervisor judgment |
| Cost/latency | low | medium | high |
| Status | `HYPOTHESIS` (v1: Silvan = 1 search, correct) | `HYPOTHESIS` (v1 loop, re-eval sans babysitting) | `HYPOTHESIS (H1)` unproven |

## Escalation (the safety net)
- Tier 1 detects "snippet didn't answer / needs structured data" → bump to Tier 2/3.
- Triage biases *up* on uncertainty; escalation catches under-routing so a misroute isn't a silent dead-end.

## Keep 1 & 3 simple
- **Tier 1:** genuinely thin — it already works when the answer is in a snippet.
- **Tier 3:** a capable model + tools + good prompt, NOT v1's quota/hard-stop/corroboration scaffolding. If Tier 3 grows as complex as v1's workflow, we've gone in a circle.
