# 09 · Hypotheses (the bets ledger)

**Why this exists.** The v1 meta-failure: unvalidated bets calcified into "principles" and nothing — not docs, not code review — caught it; **only running did.** This ledger keeps every load-bearing assumption visible, tagged, and paired with *how we'll kill it*. No doc elsewhere may cite a hypothesis as a principle.

**Rule:** a hypothesis becomes a decision only via a receipt (a run/test result). Until then it's a bet, and anything built on it inherits its risk.

| ID | Hypothesis | Status | How we kill it (validation) | Load-bearing for |
|---|---|---|---|---|
| **H1** | A capable model actually orchestrates / fetches / aggregates well | `OPEN` | Run a hard Q (Kansas) on a thin loop with a capable model; watch fetch+aggregate+answer | Tier 3, D5, the whole pivot |
| **H2** | Triage can judge complexity + findability accurately (esp. hard→easy) | `OPEN` | Labeled hard/ambiguous set; measure misroute rate, esp. hard→easy | Triage, routing |
| **H3** | Tiering beats one capable model doing everything | `OPEN` | Compare tiered vs single-capable-model on a question mix | Research Levels |
| **H4** | The retrieval primitives generalize past roll-calls/Kansas | `OPEN` | Run varied domains through fetch+extract | Carrying over §1 |
| **H5** | Tiers differ by **model class** (A: cheap→mid→capable) vs by **effort/output shape on ONE capable model** (B: all tiers capable; tiers = thin vs looped vs supervised) — *unresolved fork* | `OPEN` | H1 spike + an A-vs-B cost/quality comparison on a question mix | Tier 1/2 model class, D5, the cheap-model framing the vision rejects |

> Only cheap-model *failure* is proven so far (Findings §4). Capable-model *success* is unobserved — H1 is the foundation and it is unproven. Spike it before it hardens.
