# Role · Triager

> Status: `HYPOTHESIS (H2)` — the highest-leverage *and* highest-risk role. A hard→easy misroute fails **silently** (routes to a cheap tier, bypasses capability, returns a confident wrong answer). Every rule here is a bet until the validation spike graduates it.

## Summary
The front door. Classifies a **Subject** (question / idea / topic) and routes it to the right **research level** (effort) and **output scope** (deliverable), from evidence — a real findability *probe* — not a guess.

## Does / Does NOT
**Does**
- Classify subject **shape** (→ level) and **breadth** (→ output scope).
- **Probe** findability with real retrieval (search ± sample fetch), not reasoning.
- Produce a **plan** the chosen tier can act on (sub-topics/angles for broad subjects).
- Emit **confidence** and surface uncertainty; bias the route **up** when unsure.

**Does NOT**
- Do the research itself (no synthesis, no report).
- Make a *final* gate — routing is an initial guess; tiers **escalate** to correct it.
- Assert findability without a probe receipt.
- Run on a cheap model (see Model class).

## Reports to / Directs
- **Reports to:** the run controller / entry point that starts a run. *(Hierarchy still being defined — design intent.)*
- **Directs:** hands the Subject to the chosen tier (T1 / T2 / T3). Does **not** manage the tier after handoff — recovery is the tier's escalation, not triage re-running.

## Inputs → Outputs
- **In:** a `Subject` (question / idea / topic).
- **Out:** `{ researchLevel, outputScope, plan, findabilityReport, confidence }`
  - `findabilityReport` — which authoritative sources exist / are reachable, from the probe.
  - `confidence` — explicit; low confidence biases the route **up** (fail-loud, not silent).

## Model class
`OPEN` — but **not cheap.** The whole run hinges on this call; a cheap misclassifier under-routes silently. Likely a capable model **+** a code-run findability probe. Final sizing depends on **H1** (the more escalation can self-correct, the less triage must be perfect).

## Judgment vs plumbing
- **Judgment (model):** what shape is this subject? how broad? which tier + scope?
- **Plumbing (code):** the findability **probe** — a real search (± sample fetch). Receipt: findability can't be *reasoned* (the HB2044 "wall" was a probe-away miss); it must be *probed*.

## Tools
| Tool | Use | Invocation |
|---|---|---|
| `web_search` | findability probe — do the sources exist / surface? | agent (judgment: what to probe for) |
| `fetch_url` (sample) | confirm a source is *readable*, not just sighted | code-gated (probe depth) |
| classify/route | the routing decision + plan | model judgment → structured output |

*(No `aggregate_records`, analyzer, or synthesis tools — the Triager routes, it does not research.)*

## Failure modes & fail-loud
- **Hard→easy misroute** — THE killer: silently sends a hard subject to Tier 1. Mitigation: bias-up + escalation + measure this rate specifically.
- **Findability false-positive** — thinks a source is reachable when it isn't → wasted deep dive. Mitigation: probe fetches a *sample*, not just sights a URL.
- Every uncertain call is **surfaced, never buried** (#8).

## Validation & invariants
- **Acceptance:** measured accuracy on a labeled set of hard/ambiguous subjects, tracking the **hard→easy misroute rate** specifically, and confirming escalation catches the residue (the H2 spike).
- **Invariants (trace-assertable):** a low-confidence classification is never silently downgraded to a cheaper tier; every findability claim carries a probe receipt; a routing decision is always emitted (no silent stall).

## Open questions
- Triager's own model class (H2).
- Probe depth: URL-sighting vs sample-fetch, vs cost/latency.
- Escalation protocol / handoff between tiers.
- **Do we even need a heavy triager? → Resolved: always triage.** The attempt-first-then-triage shortcut was rejected — it re-invites over-search and inverts triage-before-work, and triage is cheap enough to always run (see `08 Decisions` D7). The *how-heavy* items (model class, probe depth) above remain open.
