# 07 · Research Levels (the differentiation core)

**Why this exists.** v1's root failure was **one-size-fits-all** — a single pipeline forced onto every question shape. This section defines the alternative: **route each question to a research level matched to its shape**, and a **triage** step that does the routing.

> Status: the entire tiering model is **HYPOTHESIS (H3)** until a run shows routing-by-complexity beats one capable model doing everything. Do not treat any tier spec below as decided.

## Two axes — route on both
Every subject is routed on two independent dimensions:
- **Research level** (effort) — Tier 1/2/3, by *complexity*. Defined below.
- **Output scope** (deliverable) — single summary … multiple in-depth reports, by *breadth*.
They are independent: a simple question can want a deep report; a broad topic can be shallow-but-wide. This section defines the **levels**; output scope is the companion axis (see `06 Features`).

## Triage (the router)
The front door: classifies a subject and routes it to a level + output scope. **Full spec: `03 Roles/Triager.md`.** The property that matters *here*: routing is an **initial guess with a safety net** (escalation, below), not a one-shot gate — so a misroute is recoverable, not silent.

## Tiers (specs TBD — collaborative)
| Tier | Intent | Model class | Control flow | Tools | Stop criteria | Status |
|---|---|---|---|---|---|---|
| **1 — Basic** | search + fetch → cited summary | cheap OK | thin | search, fetch, summarize | answer found / snippet-sufficient | `HYPOTHESIS` (v1 receipt: Silvan = 1 search, correct) |
| **2 — Structured loop** | plan → research→evaluate → synthesize | mid | looped w/ evaluator | + analyzer, records | evaluator-done / iteration cap | `HYPOTHESIS` (v1's loop; needs re-eval sans babysitting) |
| **3 — Supervised** | capable supervisor directs sub-agents | **high only** | supervisor + sub-agents | full | supervisor judgment | `HYPOTHESIS (H1)` — capable-model orchestration is UNPROVEN |


> **The Model-class column is Reading A** (class-per-tier) and is `OPEN` pending the **H5** fork — under **Reading B** all tiers run one capable model and the column collapses. Only Tier 3's **capable** class is stable across both readings (cheap-supervisor failure is proven, §4). The column rests on **D5** (`ACCEPTED-BET`, unproven H1) — not decided.
*Keep Tier 1 and Tier 3 simple — a capable model + tools + a good prompt does not need v1's scaffolding. The complexity budget goes to triage/routing, not re-babysitting each tier.*

## Escalation — makes routing recoverable
A misroute is never a silent dead-end: a level that stalls **bumps up**, and triage biases *up* on uncertainty so escalation catches the residue. **Mechanics (matrix, triggers, handoff): `02 Workflows/Escalation.md`.**

## Open questions
- Triage model class + accuracy (H2).
- Does tiering beat one capable model everywhere (H3)?
- **What ARE the tiers — model-class tiers (cheap→capable, Reading A) or effort/output modes on ONE capable model (Reading B)?** Unresolved fork; the tier docs currently assume **A** and B is the vision's "drop the cheap-model bet" reading. See `09 Hypotheses` H5. (Distinct from H3, which is *whether* to tier at all.)
