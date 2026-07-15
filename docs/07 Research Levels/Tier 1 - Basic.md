# Research Level · Tier 1 — Basic

> Status: `HYPOTHESIS (H3)` — the fast path; a v1 receipt exists (Silvan: 1 search, correct) but the tier *model* is unproven.

## Intent
The cheap, fast path: `web_search` → (fetch the authoritative source) → cited answer/summary. For subjects answerable from one authoritative source or a good snippet.

## Routes here when
Factoid / single-authoritative-source / narrow subject; triage findability probe says the answer is directly reachable.

## Model class
`cheap` **under Reading A** (cheap's one *positive* receipt — Silvan, a snippet-answerable case; cheap *success* in general is unproven, §4 proves cheap-model *failure* on hard Qs). Under **Reading B** this tier is *capable but thin*. `OPEN` pending the A/B model-class fork (`09 Hypotheses` H5) — do not treat "cheap" as decided.

## Control flow
→ orchestration in `02 Workflows/Tier 1.md`.

## Roles (→ `03 Roles`)
Tier-1 Researcher.

## Tools (→ `04 Tools`)
`web_search`, `fetch_url` (+ auto `extraction`). No `aggregate_records`, no analyzer.

## Stop criteria
Answer found **and** — for a *material claim* — fetch-verified. Otherwise escalate.

## Escalation
→ triggers + handoff in `02 Workflows/Escalation.md`.

## Output scopes supported
Single **summary** (possibly a short single report).

## Cost / latency
Low — often 1–2 tool calls.

## Failure modes & fail-loud
- **Snippet-answer for a material claim without fetching** → flag as *unverified* / escalate, never a silent success (the two-sided snippet lesson — `04 Tools/web_search.md`).
- Fails to recognize it's out of depth → must escalate loudly, not return thin.

## Open questions
- The exact **fetch-verification rule for material claims** (settle in `02 Workflows`).
