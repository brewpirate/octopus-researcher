# 05 · Product UI (user-facing)

> Status: `PROPOSED` (D3). User-facing surface. Reads the shared **run-state store (D9)** + `output/`; **never Langfuse** (that's the dev dashboard, D8). Renders the honest-negative outcome (#8).

## Prompting / trigger interface (inputs)
**Triage takes the subject + these params and decides the best course** (tier / plan / output shape) — the params are *inputs to triage*, not overrides (D7 intact). **Budget is the one HARD cap**; the rest are targets/preferences triage weighs.
- **Subject** — question / idea / topic.
- **Report depth** — quick response / a few paragraphs / a few pages. A **decoupled** dimension (not tier/level): it speaks to the **research loops needed to gather all the data** for that depth. Triage turns depth (+ params) into the **approach** (tier + loop count + plan) — "how to best get the results." Capped by **budget** (more loops cost more → hard cap) + **findability** (thin subject → honest-partial, never padded, #8).
- **Output scope** — single summary … N in-depth reports (axis 2).
- **Report template** — which output format/type to produce (→ `06 Features/Report Types`).
- **Budget** — a **HARD per-run ceiling**. If the user won't spend much, we respect it: triage plans within it, execution enforces it, hitting it → honest-partial (#8).
- **Notify** — alert on completion (async; see Notifications).

## Run history ("their requests")
Per request: subject, **duration**, **source URLs**, tier + outcome, report(s). Backed by D9 (domain metadata) + `output/` (report files).

## Report viewer + downloader
View in-app; download the report file(s). Output-scope-shaped (1 … N). Honest-negative ("none/partial found + coverage") is a first-class rendered outcome, not an error screen.

## Notifications (NEW async component)
Run completes → notify the user. Implies **async runs** (start → leave → get notified). Channel TBD (email / webhook / in-app). New infra vs v1's synchronous CLI runs.

## Design notes (both resolved)
1. **Params vs triage — resolved (named choice).** Params (depth/scope/template/budget) are **inputs to triage**, which decides the **approach** (D7 intact); **budget = HARD ceiling.** **Depth = the research *loops* needed to gather the data** (deeper → more loops) — a decoupled dimension, NOT research *level* (tier), and NOT synthesis-only (which would make depth a weak lever). Triage translates depth → loop plan (ties to Tier-2 `dountil`); budget caps (loops cost) → honest-partial if capped or thin (#8).
2. **Scope — DECIDED: single-user + durable runs.** No auth/multi-user. Runs are **durable** (survive restart) for robust async + notify. **Consequence:** D4's steering caveat **fires** (durable ⇒ `onIterationComplete` observation-only) → escalation-steering needs a **non-`onIterationComplete`** mechanism; candidate = Mastra **signals / mid-stream follow-ups** (verify under durable mode). Feeds `02 Workflows/Escalation.md`.

## Data sources (the invariant)
Domain data (history / duration / tier / outcome / URLs) ← **D9 run-state store**. Reports ← `output/`. **Never Langfuse.**
