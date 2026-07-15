# Research Level · Tier 2 — Structured Loop

> Status: `HYPOTHESIS (H3)` — this is v1's loop; it must be **re-evaluated without the cheap-model babysitting** (quotas / hard-stops / corroboration mandates) that didn't work.

## Intent
An evaluator-supervised loop for multi-step, single-domain subjects that need fetch + extract + maybe aggregation. `plan → dountil(research → evaluate) → synthesize`.

## Routes here when
Multi-step but single-domain; needs fetched data and/or a computed count; more than a snippet, less than cross-source orchestration.

## Model class
`mid` **under Reading A**; under **Reading B**, capable-but-looped. `OPEN` pending the A/B model-class fork (`09 Hypotheses` H5).

## Control flow
→ orchestration in `02 Workflows/Tier 2.md`.

## Roles (→ `03 Roles`)
Searcher, Analyzer, Evaluator (code-side supervisor), Synthesizer.

## Tools (→ `04 Tools`)
`web_search`, `fetch_url`, `extraction` (code-driven), `aggregate_records` (**code-gated**), analyzer delegation.

## Stop criteria
Evaluator-done, no-progress (with an evidence floor), or the iteration cap.

## Escalation
→ triggers + handoff in `02 Workflows/Escalation.md`.

## Output scopes supported
Summary … a single in-depth **report**.

## Cost / latency
Medium — several passes.

## Failure modes & fail-loud
- **Over-search / under-fetch** (v1: ~20 searches : 2 fetches) — trace-assert the fetch:search ratio.
- **`aggregate_records` never fires** → code-gate it, don't rely on the model.
- **`sourceCount: 0` while citing** → citation-integrity gate at synthesis.

## Open questions
- **Where the `aggregate_records` code-gate fires** (Evaluator-triggered vs synthesize-time) — the marquee v1 fix.
- What scaffolding (if any) survives once the model class is mid/capable, not cheap.
