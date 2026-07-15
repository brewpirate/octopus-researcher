# 99 · Findings — v1 Code Inventory (source/reference)

**Purpose.** A receipts-backed map of what exists in the v1 repo (`deep-research-ts`), tagged for the pivot: what to **carry over**, what to **rethink**, what to **shed**. This is a *reference* for planning, not a decision doc. Every "PROVEN" cites something we observed this session; unproven claims are marked.

**Status legend**
- `PROVEN` — observed working with a receipt (log/run/test) this session.
- `HYPOTHESIS` — plausible, not validated.
- `OPEN` — unknown / untested.

**Disposition legend**
- **KEEP** — reusable primitive, largely framework-agnostic. The crown jewels.
- **RETHINK** — exists to serve the one-size-fits-all pipeline; concept may survive, form should not be assumed.
- **SHED** — platform/framework friction that cost more than it returned.

---

## 1. KEEP — the reusable data layer (framework-agnostic, proven)

> Verdict: **data-getting is solved.** This layer has no Mastra coupling and carries over near-verbatim.

| Module | What it does | Status | Notes |
|---|---|---|---|
| `lib/fetch.ts` | Tiered fetch: tier-1 HTTP → tier-2 CF-solve; PDF via `unpdf`; emits diagnostics | PROVEN | SB355 roll-call: tier-1 403 → tier-2 `ok`, 5775-char markdown |
| `lib/browser-fetch.ts` | FlareSolverr client (`renderViaFlareSolverr`) | PROVEN | Container logs: every LegiScan request → "Challenge solved!" |
| `lib/html-to-markdown.ts` | #46 table-aware extraction (Readability + data-table→GFM) | PROVEN | Real SB355 page → **41-row** GFM table w/ names, party, Yea/Nay |
| `lib/markdown-tables.ts` | GFM table parse/format helpers | PROVEN (unit) | — |
| `lib/aggregate-records.ts` | Deterministic distinct-count/dedup over GFM tables | PROVEN (unit) | Pure logic; the *tool wrapper* is coupled, this lib is not |
| `lib/search.ts` + `lib/search-providers/*` (tavily, brave, searxng, ddg) | Multi-provider search w/ rotation + fallback | PROVEN | Returns titles+URLs+**snippets**; providers pluggable |
| `lib/findings.ts`, `lib/errors.ts` | Findings formatting, error helpers | PROVEN (unit) | Small, portable |
| `storage/paths.ts` | Data-location helpers under `dataHome` | PROVEN | Portable |
| `config.ts` / `config-schema.ts` | TOML config + Zod schema (providers, tasks, quotas) | PROVEN | Config *pattern* is reusable; some fields are v1-pipeline-specific |

## 2. RETHINK — the one-size-fits-all pipeline (the root failure)

> These exist to force **one pipeline onto every question**. The concepts (a research loop, roles, a results store) may survive; the *single-shape* assumption must not.

| Module | Role in v1 | Disposition | Why |
|---|---|---|---|
| `workflows/research.workflow.ts` | THE pipeline: `plan → dountil(research→evaluate) → synthesize` | RETHINK | One control flow for all question shapes — the thing the pivot rejects |
| `run.ts` | Pipeline glue: `searcherPassOptions`, `evaluatePass`, `buildSynthesizePrompt` | RETHINK | Tightly bound to the single loop |
| `lib/research-loop.ts` | `decideNextStep`, `buildSearcherInstruction`, gap logic (pure) | RETHINK | Pure + testable, but designed for the one loop |
| `agents/{searcher,analyzer,evaluator,synthesizer}.agent.ts` | Fixed 4-role structure | RETHINK | Roles are reusable *ideas*; the fixed wiring is not |
| `prompts.ts` | Agent prompts | RETHINK | Encode single-pipeline + cheap-model assumptions (e.g. over-corroboration, `aggregate_records` MUST) |
| `tools/*.tool.ts` (fetch-url, web-search, aggregate-records, think) | Mastra tool wrappers over the KEEP libs | RETHINK | Wrappers are Mastra-shaped; underlying libs (§1) are portable |
| `lib/tool-hooks.ts`, `storage/quota.ts` | Per-run/per-pass budgets + anti-loop | RETHINK → likely SHED | Cheap-model *babysitting*; did not rescue the weak model (see §4) |
| `storage/run-progress.ts` | In-memory results/coverage store (`ResultRecord`) | RETHINK | The record store is a good idea; in-memory + coupling are v1 choices |
| `scorers/*` (scorecard, judge) | Eval scoring | RETHINK (concept KEEP) | The scorecard-judge idea is valuable for the eval layer |

## 3. SHED — platform/framework friction

> Cost more than it returned this session.

| Module / thing | Disposition | Receipt |
|---|---|---|
| **Mastra Studio** | SHED | Served a **stale 2026-07-09 agent snapshot** (`app.db` `mastra_agent_versions` v1) that diverged from running code — nearly derailed a multi-turn diagnosis |
| `storage/store.ts` (MastraCompositeStore, agent persistence/versioning) | SHED / re-decide | Source of the stale-snapshot divergence; agent-versioning we didn't want |
| `index.ts` (Mastra instance wiring) | RE-DECIDE | If we thin/drop Mastra, this is the boundary |
| `storage/memory.ts`, `storage/workspace.ts` (Mastra Memory, AgentFS) | RE-DECIDE | Mastra/AgentFS-specific; keep only if the new loop needs them |
| `scripts/investigate-run.ts` | SHED (concept → Langfuse) | Hand-rolled trace reconstruction — exactly what Langfuse gives out of the box |
| `storage/research-queue.ts` (single-run mutex) | KEEP-ish | Simple, portable; needed because DuckDB is single-writer (may not apply in new stack) |
| `scripts/gate.ts` | KEEP | Dev tooling (`check:all`), stack-agnostic enough |

## 4. Session receipts (the evidence the pivot rests on)

- **Retrieval + extraction work.** flaresolverr solves LegiScan CF; `html-to-markdown` produced the 41-row roll-call table (names/party/votes). `[PROVEN]`
- **The model answers from `web_search` snippets and under-uses `fetch_url`.** Simple Q (Silvan): **1 search, 0 fetches, correct**. Hard Q (Kansas): **~20 searches : 2 fetches**, no answer. `[PROVEN]`
- **`aggregate_records` never called** (0×) across runs, despite a MUST in the prompt and the tool being available. Data-shaping left to the model doesn't happen. `[PROVEN]`
- **Over-search is NOT caused by the corroboration prompt.** Controlled run with authoritative-first wording: identical **20:2**. `[PROVEN — hypothesis falsified]`
- **The "Journal-PDF wall" was a findability/triage MISS, not a real wall.** The 2017 HB2044 LegiScan roll-call URL exists (`/KS/rollcall/HB2044/id/616898`). `[PROVEN — findable; names not fetch-confirmed]`
- **Per-agent (per-pass) budgets were a regression.** They 4×'d searches (10→40) with no answer gain — search volume was never the bottleneck. `[PROVEN]`
- **Synthesize can hang** (no per-call timeout on `generate`), leaving the run `pending` and holding the single-run slot. `[PROVEN]`
- **`sourceCount: 0` but 3 sources cited** — the model cites snippet URLs it never fetched/verified. Citation-integrity gap. `[PROVEN]`

## 5. Load-bearing UNVALIDATED assumptions of the pivot (do NOT let these calcify)

- **H1: a capable model actually orchestrates/fetches/aggregates well.** Only cheap-model *failure* is proven; capable-model *success* is unobserved. `[HYPOTHESIS]`
- **H2: triage can judge complexity + findability accurately** (esp. hard→easy). The exact judgment that failed all session. `[HYPOTHESIS]`
- **H3: tiering beats one capable model doing everything.** Tiers could be unnecessary complexity if H1 is strong. `[HYPOTHESIS]`
- **H4: the retrieval primitives generalize** past the one Kansas/roll-call domain. `[OPEN]`

---

*This is a findings/reference doc: facts + receipts, not decisions. Decisions live in the `08 Decisions` docs with their own status tags; bets live in the hypotheses ledger.*
