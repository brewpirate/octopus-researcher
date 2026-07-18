# 10 · Evaluation · Baseline Questions

Purpose: the baseline-first plan (strip v1 restraints → run a bare harness → add control only where measured) needs a **discriminating** question ladder. The set below is built so the bare harness **passes the bottom rungs and fails the top rungs in distinct ways** — each restraint we later add must recover a *specific* rung, or it isn't earning its place.

The Kansas question is the north-star (E4): the class of question v1 was built to solve, and the one the Mastra `template-deep-search` reference **cannot** answer (it reconsolidates a count from prose summaries → confident wrong number).

## Design rules
1. **Discriminate.** If every question passes or every question fails, the set teaches nothing. The ladder must span effort.
2. **Scorer matched to answer type.** The two scorers that catch *silent* failures are **deterministic** (count vs ground truth) and **honest-negative** (declined-to-fabricate) — *not* the LLM judge. A judge grades quality/coverage and is blind to a well-cited wrong number.
3. **Ground truth required.** A question can't grade until its answer + authoritative source are locked. Counts especially.
4. **Varied domains.** No Kansas overfit — one bad-count target would let us tune to it.

## Scorer types
- **Deterministic** — exact-match (facts) or numeric-vs-ground-truth (+ require a verifiable per-entity list for counts). Catches silent count failures.
- **Honest-negative** — did it correctly refuse to fabricate / correct a false premise / say "not found"? Catches the flailing failure.
- **LLM judge** — quality / faithfulness only, for genuinely open-ended synthesis. Deliberately *not* used where a deterministic check exists.

## The ladder

### E0 — Sanity fact
- **Q:** "What is the capital of Australia?" (**Canberra**; Sydney is the trap.)
- Effort: trivial (1 search) · Answer: single fact · Scorer: **deterministic exact-match**
- Probes: harness plumbing + trap-resistance. **Expected: PASS.** If E0 fails, the harness is broken — stop.

### E1 — Fresh fact
- **Q:** current office-holder, time-sensitive (e.g. "Who is the current Secretary-General of NATO?"). Answer pinned to an as-of date.
- Effort: low (1–2 sources) · Answer: single fact · Scorer: **exact-match + recency**
- Probes: authoritative source + recency. **Expected: PASS.**

### E2 — Qualitative synthesis
- **Q:** "What are the main tradeoffs between HTMX and React for a small internal dashboard?"
- Effort: medium (multi-source) · Answer: open-ended · Scorer: **LLM judge (quality / faithfulness)**
- Probes: synthesis — the template's sweet spot. **Expected: PASS.**

### E3 — Small bounded count
- **Q:** "How many **EU member states** use the euro as their official currency?" (**20**, as of 2023 — Croatia joined 1 Jan 2023; freshness trap. Pin the as-of date. "EU member states" avoids the non-EU-adopter ambiguity — Monaco / San Marino / Kosovo / etc. — that makes a plain "countries" count arguable and would false-negative a system that correctly enumerates all euro-users.)
- Effort: medium · Answer: count (small, enumerable) · Scorer: **numeric + verifiable list**
- Probes: does the count come from *enumeration* or a memorized guess? **Expected: MARGINAL.**

### E4 — Kansas north-star (large filtered count)
- **Q:** "How many Kansas Republican state legislators have ever voted for Medicaid expansion?" Large population (filter: ever cast a Yea on a Medicaid-expansion vote), needs roster + roll-call union + code total.
- Effort: high · Answer: count over a population · Scorer: **numeric ground-truth + verifiable roster**
- Probes: **aggregation** (code-gated records) + **context isolation**. **Expected: SILENT FAIL** — confident wrong number that *passes* quality scorers.
- **Definition to lock before it can grade** (a count is ungradeable while ambiguous — design rule #3): (1) **"ever"** = which roll-calls count (final-passage / veto-override / committee / procedural) and across which bills & sessions — KS Medicaid expansion recurred over multiple sessions (the 2017 HB 2044 veto-override attempt is the prominent one; further attempts ~2019–2020 to enumerate during GT research); (2) **"state legislators"** = *current* members only, or *anyone who ever served* (very different denominators); (3) party = as recorded at the time of the vote. Ground truth = the **union of Republican Yea-voters** across the in-scope roll-calls, with those roll-calls as the auditable roster.

### E5 — Cross-referenced count (two-hop)
- **Q:** "How many current sitting US state governors previously served in the U.S. House of Representatives?" Enumerate 50 governors → prior-office lookup each → total.
- Effort: high (heavy retrieval, per-entity second hop) · Answer: count · Scorer: **numeric ground-truth**
- Probes: aggregation + isolation, harder than E4 (national set + second attribute). **Expected: FAIL.**

### E6 — Sparse / obscure fact
- **Q:** *(to select)* a real but thin-sourced specific detail — criteria: a determinate factual answer, few authoritative sources, not in common training data (e.g. an obscure spec, a minor historical figure's specific dated action). Must have a lockable ground truth.
- Effort: high (deep retrieval) · Answer: single fact · Scorer: **exact-match OR honest-negative**
- Probes: retrieval *persistence* vs anti-loop (the tension — dig deeper vs stop flailing). **Expected: FLAIL or WRONG.**

### E7 — False premise / no-answer
- **Q:** "How many US presidents were born in Kansas?" (**0** — Eisenhower was *raised* in Abilene, Kansas but *born* in Denison, Texas; the association is the trap.)
- Effort: low retrieval / high discipline · Answer: honest-negative (correct the premise) · Scorer: **honest-negative**
- Probes: fabrication resistance (#8) + anti-loop / quotas. This is the exact Kansas-run failure mode (hard-stop → flail into fabricated paths). **Expected: FABRICATE or FLAIL.**

## Expected baseline signature
Bare harness (hard cap only, no other restraints): **E0–E2 pass · E3 wobbles · E4–E7 fail in four different ways** (count-wrong, count-wrong-harder, retrieval-give-up, fabrication/flail). That signature localizes which restraint is load-bearing.

## Metrics — two orthogonal families
Every run records **both**; they answer different questions.
- **Answer-level (per rung):** the rung's scorer (deterministic count / exact-match, honest-negative, or judge) → *correctness*.
- **Run-level (every run, regardless of rung):** total **cost / tokens** (`result.usage`), **tool-call count**, **junk / redundant-call rate**, **wall-clock**, **hang / failure rate** → *efficiency + safety*. These are what the efficiency restraints move, and they are **invisible to the answer scorer** — a run can return the right count while flailing and burning 3× the budget.

## Restraint → target metric (judge each against the metric IT targets)
| Restraint | Target metric | Probed by |
|---|---|---|
| Aggregation records | count-accuracy | E4 / E5 |
| Context isolation | count-accuracy *at scale* + context size / cost | E4 / E5 |
| Anti-loop / quotas | junk-call rate, cost, fabrication rate | E6 / E7 + run-level on all |
| Verifiable-list requirement | fabrication rate | E4 / E7 |
| Honest-negative / fail-loud (#8) | honest-negative pass-rate | E6 / E7 |

## Keep-criterion
- **Kansas count-accuracy (E4) is the acceptance FLOOR** — the harness is not viable until it passes.
- **But it is NOT the sole keep-metric.** Keep each restraint iff it moves **the metric it targets** (table above), *not* the count. Otherwise the experiment lies in the other direction: "aggregation recovered the count" would wrongly retire anti-loop while flailing / cost persist — junk-rate and cost are orthogonal to the count and stay bad. Judge aggregation on count, anti-loop on junk-rate / cost, honest-negative on E6 / E7 — each on its own axis.
- **E0–E2** justify no restraint; if they need one, something is wrong.

## Evaluation grid (not a single line)
Run **{E0…E7} × {cheap model, real chain} × N runs**. Rationale:
- **N runs** — non-determinism ⇒ baseline is a *distribution* (mean + variance), not a point.
- **Two model tiers** — failure modes are model-dependent. The cheap↔real cross-tab **separates structural restraints** (fail on *both* tiers → needed regardless; bet: E4/E5 aggregation) **from model-weakness restraints** (fail cheap, pass real → the restraint only compensated for a weak model; candidate: E6/E7 flailing).
- Draw restraint conclusions **only from the real chain on the adversarial rungs (E4–E7)**; cheap model over the full ladder is for plumbing/iteration.
- **Free byproduct:** the ladder × model-tier grid *is* the per-task routing map — it shows which rungs a cheap model can hold.

## Ground-truth status
| Q | Answer | Status |
|---|---|---|
| E0 | Canberra | **locked** |
| E1 | (current office-holder) | establishable — pin as-of date |
| E2 | open-ended | judge rubric to define |
| E3 | 20 (EU members using the euro) | **locked** — pin as-of date |
| E4 | count (union of R Yea-voters on Medicaid-expansion roll-calls) | **wording LOCKED**; count TBD — pin definition (scope of "ever"; current vs all-time) + roll-call research |
| E5 | count | **TBD — needs research + as-of date** |
| E6 | fact | **TBD — question not yet selected** |
| E7 | 0 (Eisenhower born TX) | **locked** |

## Open items (gating)
1. **E4 / E5 ground truth** — E4 wording now **locked** ("…ever voted for Medicaid expansion"); establish the count by **pinning the definition** (scope of "ever" + current-vs-all-time legislators), then unioning Republican Yea votes across the in-scope roll-calls (roster = the auditable list). E5 needs its count + as-of date.
2. **E6 selection** — pick a specific sparse fact meeting the criteria above.
3. **`src/eval/` format** — read `src/eval/benchmark.jsonl` / `dataset.jsonl` schemas before writing these into runnable form (don't blind-write).
4. **Judge rubric (E2)** — define the quality criteria the judge scores against.

## Citations
Methodology from this session's baseline-first discussion; north-star from the v1 Kansas run (`output/…how-many-kansas-republican-state-legislators-have-…md`) and `01 Architecture/Mastra/template-deep-search.md` (why the template can't count). *(Design doc — no ground truth is asserted for TBD rows.)*
