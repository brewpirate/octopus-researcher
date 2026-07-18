# Mastra · Scorers / Evals (verified, v1.50.1)

Verified facts + options; use **deferred**. `@mastra/evals`. Scorers = automated output evaluation (model-graded / rule-based / statistical) returning **scores** (0-1). Stable.

## Live evaluations
Attach to an agent or workflow step: `scorers:{ name:{ scorer, sampling:{ type:'ratio', rate } } }`. Runs **async in the background** (non-blocking); `rate` 0-1 = sampled fraction. Results auto-persist to the **`mastra_scorers` table** (the `scores` domain, `storage.md`) and emit as **`ScoreEvent`** on the observability bus (`tracing.md`) → trace-correlated, Langfuse-exportable.

## Trace evaluations
Score **historical traces / spans** (needs observability configured, `observability.md`) — batch / past-performance / debugging.

## Kinds
- **Built-in** (`@mastra/evals/scorers/prebuilt`): `createAnswerRelevancyScorer({ model })`, `createToxicityScorer({ model })`, … (textual / classification / prompt-eng).
- **Custom scorers** — your own prompt + scoring fn (model-graded LLM judge, or code).
- **Quick Checks** — fast **deterministic** assertions on text + tool usage.

Register on the instance: `new Mastra({ scorers })`. Studio **Evaluate** tab: datasets + experiments (per-item scores, pass/fail, version tags).

## Custom scorers (`createScorer`)
`createScorer({ id, description, type?, judge? })` + a chained **4-step pipeline**: `.preprocess?` → `.analyze?` → `.generateScore` (required, → number) → `.generateReason?`. Each step is a **function** (deterministic JS) **or** a **prompt object** (`{ description, outputSchema, createPrompt }` → runs the `judge` LLM; output at `results.<step>StepResult`). Mix freely (function preprocess + LLM analyze). `judge:{ model, instructions }` only needed for prompt-object steps. **`type:'agent'`** types `run.input`/`output` and lets **one scorer serve both live + trace scoring**. `prepareRun: filterRun({ partTypes, maxRememberedMessages })` trims run data before scoring.

## Gates, verdicts & CI (`runEvals`)
`runEvals({ data, target, gates?, scorers? })` → batch eval yielding a single **`verdict`**:
- **Gates** (`gates:[…]`) — scorers that must **average 1.0** across items (hard requirements; run first). `@mastra/evals/checks`: `checks.calledTool('search')`, `checks.noToolErrors()`, `checks.includes('…')` — zero-LLM binary micro-scorers, natural gates. Gate-only runs allowed (`scorers` optional if ≥1 gate).
- **Thresholds** — `{ scorer, threshold }`: number = min; `{ max }` for bad-when-high (hallucination / toxicity); `{ min, max }` range. Bare scorer = tracked only.
- **Verdict:** `failed` (a gate <1.0) / `scored` (gates pass, a threshold missed) / `passed` (all gates 1.0 + thresholds met). CI: `verdict==='failed'` ⇒ `exit(1)`.

## Relevance to our design (facts, not decided)
- **Maps to our eval harness (D1, `src/eval/`):** Mastra scorers + datasets + experiments are native eval infra; **the judge** = a model-graded **custom scorer**; `src/eval/scorers/scorecard` = scorer outputs; `dataset.jsonl` / `benchmark.jsonl` → Studio dataset items / experiments.
- **Two native eval paths (choice):** `@mastra/evals` (`mastra_scorers` table + Studio) **vs** Langfuse datasets / evaluations (`observability.md` `.client`). Both persist + compare; pick one home.
- **`runEvals` gates + verdict ↔ our eval harness + gate pipeline (D1, `scripts/gate.ts`):** the **cited-report requirement** = a **gate** (`checks`-style — must score 1.0 or `failed`); **the judge** = a **threshold** scorer (quality ≥ X). Single `verdict` → CI exit code, mirroring `check:all`. Directly serves the baseline ladder (`10 Evaluation`): deterministic gates + judge thresholds are its exact scorer types.
- **Async sampling** → live scoring doesn't block a run; `rate<1` caps eval cost. Scores land in the `scores` domain (needs that store; `storage.md` domain matrix).
- **gate/judge split = function vs prompt-object steps:** the **cited-report gate** is a **function** scorer (deterministic citation-parse → 1/0 — the docs' `quoteSourcesScorer` is nearly it); **the judge** is a **prompt-object** scorer (LLM `analyze` → quality). `type:'agent'` reuses one scorer live + on traces; `prepareRun`/`filterRun` trims big fetched content before scoring; `generateReason` → the scorecard explanation. **This is the concrete build path for the `10 Evaluation` scorers** (incl. the E4 roster-verification scorer).

## Citations
Sources: [docs/evals/overview](https://mastra.ai/docs/evals/overview) · [gates-and-verdicts](https://mastra.ai/docs/evals/gates-and-verdicts) · [custom-scorers](https://mastra.ai/docs/evals/custom-scorers) · [reference/evals/run-evals](https://mastra.ai/reference/evals/run-evals) · [create-scorer](https://mastra.ai/reference/evals/create-scorer) · [filter-run](https://mastra.ai/reference/evals/filter-run) · [checks](https://mastra.ai/reference/evals/checks). *(Links verified in `llms.txt`; v1.50.1.)*
