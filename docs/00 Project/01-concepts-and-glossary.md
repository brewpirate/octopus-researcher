# Concepts & Glossary

- **Subject** — the top-level input the system researches: a *question, idea, or topic*. Triage, research level, and output scope are all derived from it.
- **Triage** — the front door. Classifies a question's *shape* and *source findability*, then routes it to a research level. Does a real findability *probe*, not a guess. `HYPOTHESIS (H2)`
- **Research level (tier)** — a mode of answering matched to question shape: Tier 1 (basic), Tier 2 (structured loop), Tier 3 (supervised). `HYPOTHESIS (H3)`
- **Output scope (deliverable)** — the *shape and breadth of what's produced*, matched to the subject's scope: from a single **summary** to **multiple in-depth reports**. A separate axis from research level (effort): a simple question can still want a deep report; a broad topic can be shallow-but-wide. `HYPOTHESIS` (two-axis model is design intent).
- **Role** — a responsibility (triager, researcher, analyzer, evaluator, synthesizer, supervisor), with a model class and a judgment-vs-plumbing boundary. Distinct from its *implementation* (agent, code function, or tool).
- **Material claim** — a fact the answer depends on (a number, name, date, count). The unit corroboration/citation attach to.
- **Finding vs Record** —
  - **Record**: a code-captured structured artifact from a fetched page (`{url, title, extractedData, fetchedAt}`). Source of citations/counts. `PROVEN` concept (v1 `run-progress`).
  - **Finding**: a model-authored narrative summary. Steers prose; must NOT be the source of numbers.
- **Citation** — a source URL attached to a claim. **Integrity rule:** cite only what was *fetched and read*, never a raw snippet. `PROVEN gap` (v1 cited 3 unfetched snippet URLs, `sourceCount: 0`).
- **Corroboration** — independent agreement for a material claim. Authoritative/official record → one source suffices; informal → ≥1 independent source. Independence = different origin (a wire story reprinted twice = one source).
- **Findability** — whether a needed source *exists in fetchable form and can be located*. Distinct from readability (PDF reading solved via `unpdf`). `PROVEN`: judged by *probing*, not reasoning (the HB2044 "wall").
- **Escalation** — a lower tier bumping to a higher one when it stalls; the safety net that makes a triage misroute recoverable.
- **Invariant** — a property that must hold on a run's *outcome* no matter which path the agent took (e.g., a needed count was computed; every cited URL was fetched; nothing hung). The unit behavioral validation asserts on (#7/#8) — not an expected step *sequence*, which non-determinism breaks. `PROVEN (need)`
- **Trace** — the recorded, structured record of what actually happened in a run (steps, tool calls, args, outcomes, timings). The substrate both human debugging (#5) and automated behavioral validation (#7) query.
- **Silent failure / fail-loud** — a *silent failure* leaves no loud signal: the run stays "green" while the behavior is wrong (`aggregate_records` never called; `sourceCount: 0` while citing sources; a `pending` hang). *Fail-loud* is the cure — a component that cannot do its job says so explicitly (#7/#8). `PROVEN gap`
- **Port / Adapter** — the seam between our domain logic and an external dependency (agent engine, model provider, trace sink, memory). We own the thin **port** (interface + contract, including telemetry + fail-loud requirements); the vendor sits behind an **adapter**. Vendor-risk hedge + control of cross-cutting concerns; keep the coupled surface small (#9).
