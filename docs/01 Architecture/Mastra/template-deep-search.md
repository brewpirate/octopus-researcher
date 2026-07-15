# Reference · Mastra `template-deep-search` (analysis, main @ 2026-07)

Mastra's official deep-research template, read against our design. Source: `github.com/mastra-ai/mastra/templates/template-deep-search`. **Not our code** — a comparison.

## What it is
Self-evaluating web research → sourced answer. **Exa** for search + scrape. 4 agents + one workflow; runs in Studio with a HITL clarify step. Storage `LibSQLStore(':memory:')`, `PinoLogger`.

## Architecture
**Workflow** `deep-search` (shared `stateSchema` via `setState` / `state`):
`clarifyIntent` → **`.dountil(searchPass, ({ iterationCount, state }) => iterationCount >= 4 || state.answerIsSatisfactory)`** → `finalizeAnswer`.
- **`searchPass`** (nested workflow): `generateQueries` → `search` → `evaluateResults`.
- **`clarifyIntent`** — `suspend({ assistantMessage })` with 3 questions, `resume({ clarifiedIntent })` (HITL).
- **`search`** — `exa.search(query, { numResults:10, contents:{ summary:true } })` per query, `Promise.all`.

**Agents** (all judgment, all `structuredOutput` Zod):
`intentClarifier` → 3 questions · `researchPlanner` → 3-5 queries (sees prior queries + gaps, avoids repeats) · `searchResultEvaluator` → `{ answerIsSatisfactory, gaps[] }` (errs toward insufficient; coverage ≥2 sources/aspect) · `answerer` → markdown + `[title](url)` citations.

## Validates our design
- **Code owns the flow, agents judge** — the flow is `createStep` / `createWorkflow`; agents only clarify / plan / evaluate / answer. (Our core principle.)
- **`dountil` + hard iteration cap** (`>= 4`) = the hard-cap safety floor (`10 Evaluation`) + `control-flow.md`.
- **Structured output everywhere** (Zod) = `structured-output.md`.
- **Nested workflow** (`searchPass` inside `dountil`) = `control-flow.md` decomposition.
- **Cited answer + honest exhaustion note** ("may not have all the info") = cited-report requirement + honest-negative / fail-loud.

## Where we differ (and why ours)
- **Search — Exa (hosted) vs our local-first SearXNG + FlareSolverr** (D6). Exa validates the hosted pattern; local-first is our default, Tavily / Exa optional cloud (`tools.md`).
- **Termination — model-judged `answerIsSatisfactory` + cap vs a code-side tool budget + cap.** The template has **no per-call quota / anti-loop** — only the iteration cap; a pass can burn junk calls. A `beforeToolCall` veto would be stricter — **whether we need it is on trial (`10 Evaluation`)**, and this template is the bare baseline that tests exactly that.
- **Flat 4-agent vs tier delegation + context isolation.** The template feeds the **full `searchResults` JSON** into each agent prompt — no isolation; it grows with every iteration. (Tiering is **H3, on trial**; the template is the flat baseline H3 is measured against.)
- **State — in-memory workflow `state` (JSON) vs a persistent run-state store (D9) + code-recorded structured records.** The template answers *from the searchResults JSON* (model reconsolidates); code-recorded findings would make **numbers / citations come from recorded data**, not re-derived — **the aggregation bet, on trial (`10 Evaluation` E4/E5).**
- **Durability — `:memory:` (no restart survival) vs our LibSQL / Postgres `default` + durable snapshots** (`durability-and-run-state.md`).
- **Interactive HITL clarify vs our autonomous fire-and-forget** (single-user-durable, notify-on-completion, `05 UI`). Their `clarifyIntent` suspend / resume is the interactive-first model; we deferred HITL (`submitPlanTool` is the primitive if we add it).

## Patterns worth borrowing
- **Dedicated evaluator agent** returning `{ answerIsSatisfactory, gaps[] }` — a clean self-eval unit; gaps feed the next `generateQueries`. (Our Analyzer could emit this explicitly.)
- **Gap-driven planner** — sees prior queries + known gaps, avoids repeats, first-pass-broad then gap-targeted. Good anti-redundancy for our query expansion.
- **Structured per-step logging** — `log.info('step start' | 'state update', { step, …fields })`. Cheap, greppable; mirrors our `runId` correlation (`logging.md`).
- **Exhaustion note** in finalize — explicit "best attempt on available info" when unsatisfied. Aligns with honest-negative / fail-loud.

## Citations
`github.com/mastra-ai/mastra/templates/template-deep-search` (`src/mastra/workflows/deep-search-workflow.ts`, `agents/*.ts`, `index.ts`; main @ 2026-07). *(Read from source.)*
