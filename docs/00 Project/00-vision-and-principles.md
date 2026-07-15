# Vision & Principles 

## What it is
A research system that investigates a **question, idea, or topic** and produces output scaled to the subject — from a **single summary** to **multiple in-depth reports**. Unlike v1, it **matches both its research approach *and* its output depth/breadth to the shape and scope of the subject**, instead of forcing one pipeline and one output on everything.

## Principles

1. **Data-getting is solved; orchestration logic is the frontier.** `PROVEN`
   v1's retrieval + extraction work (CF-solve, #46 table extraction → 41-row roll-call, multi-provider search). Every failure this session was in *deciding what to do with tools*, not in the tools.

2. **Don't scaffold weak models — it doesn't rescue them.** `PROVEN`
   v1 wrapped cheap models in quotas, hard-stops, corroboration rules, aggregate mandates. The cheap model still over-searched, never aggregated, answered from snippets — *with* all of it in place.

3. **Route by complexity; model-class is a function of tier.** `HYPOTHESIS (H1, H3)`
   The proposed replacement for one-size-fits-all: cheap where it demonstrably works (simple factoids), capable where orchestration is needed. Unproven — capable-model *success* is unobserved; only cheap-model *failure* is proven.

4. **Triage before work.** `HYPOTHESIS (H2)`
   Classify shape + findability first, route accordingly. High-leverage AND high-risk — a hard→easy misroute fails silently. Triage feasibility/accuracy is unproven.

5. **Observability is a MUST — data-driven, with receipts.** `MUST (need PROVEN)`
   Every run is documented and traced so problems are diagnosed from data, not guessed. This session was the proof: v1's failures were only found by reconstructing runs from raw logs — so a tight debug + reporting system is first-class, not bolted on. Tracing + data are imperative. Studio was a net-negative debugger (`PROVEN`); a real trace layer (Langfuse) + own UI is the replacement (`PROPOSED`).

6. **Run before you lock; a bet is not a decision.** `PROVEN (meta)`
   v1 died because unvalidated bets calcified into ADRs nobody re-examined; only *running* caught the failures. Every load-bearing assumption stays in the Hypotheses ledger until a receipt graduates it.

7. **Validation-first & fail-loud — validate at the RUN/behavior level, not just units.** `MUST (need PROVEN)`
   Build the validation harness before the features, and pitch it where silent failures actually live: **real runs + trace assertions**, not unit tests. Decisive receipt — v1's `check:all` was fully green (tsc + vitest, 56/47/58/56) during the *same* run that over-searched 40:2, never called `aggregate_records`, cited unfetched snippets, and hung silently at synthesize. **Unit-green ≠ behavior-correct.** So the harness asserts on traces of actual runs: did `aggregate_records` fire when a count was needed? is the fetch:search ratio sane? are cited URLs actually fetched? did any step go `pending`/hang with no error? Unit tests on the deterministic layers (retrieval/extraction/aggregation) stay valuable but are *necessary-not-sufficient*. **No silent failures** — a component that cannot do its job says so loudly. Only *running and checking behavior* caught v1's bugs; make that the gate.

8. **Design for non-determinism — cover the path *space*, not the happy path.** `MUST (need PROVEN)`
   Agents take different routes on the same input, including routes we never planned for. Every v1 failure was an *unanticipated path*: search-looping instead of fetching, answering from a snippet, skipping `aggregate_records`, wandering into `read_file`, hanging at synthesize — we built for the one path we imagined and the model took others. So: assert **invariants that must hold on ANY path** (the count got computed, cited URLs were fetched, nothing hung) rather than an expected sequence; and design every component to **fail loud and escalate** when a run leaves the expected path, instead of assuming it won't.

9. **Build for change — structure that absorbs big pivots without rewrites.** `MUST (need PROVEN)`
   Most of this design rests on unvalidated bets (H1–H4); when a bet fails we change course hard, so the structure must expect churn. The pivot is the receipt: v1's *framework-coupled* orchestration resisted change enough to force a full rewrite, while its *framework-agnostic* primitives (retrieval/extraction/search/aggregate) carried over untouched — and they carried because they were **plain functions with clean I/O, not because they were abstracted.** So flexibility comes from **fewer couplings and boring boundaries, not more indirection**: keep the data layer independent of the control layer independent of the providers independent of the framework. **Simplicity IS the flexibility mechanism** — swappability is a property of clean boundaries, not of extensibility/abstraction layers built up front (that speculative over-building is what bloated v1; see #2). Plan for revision, not permanence: prefer boring, replaceable parts over clever, entangled ones.

## Non-goals (proposed)
- Not "autonomous deep research on any question" — some questions are source-limited, not logic-limited.
- Not model-agnostic-at-all-costs — capability is bought where it pays (Tier 3).
