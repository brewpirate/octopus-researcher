# Tool · findability_probe

> Status: `HYPOTHESIS (H2)` — new; the Triager's core mechanism, unproven.

## Summary
Test whether the authoritative source(s) a subject needs actually **exist in fetchable form and can be located** — by doing real retrieval, not by the model reasoning about it.

## Invocation model
**`code-driven`** — the Triager runs it as a probe; findability is not a model opinion.

## Inputs → Outputs
- **In:** `{ subject / claim to source }`
- **Out:** `{ reachable: bool, candidates[], evidence }` (a sample fetch confirming readability, not just a URL sighting)

## Used by
Triager (to route: if unreachable, say so up front instead of routing a doomed deep dive).

## Backing
New. Composed from `web_search` (± sample `fetch_url`). Receipt for *why*: the HB2044 "wall" was a probe-away miss — I asserted unfindable by reasoning; one search showed the LegiScan URL exists.

## Failure modes & fail-loud
- **False-positive:** URL sighted but not actually fetchable/readable → wasted deep dive. Mitigation: the probe must *sample-fetch*, not just see a link.
- False-negative: gives up before probing enough → under-routes. Bound + surface confidence.

## Open questions
- Probe depth vs cost/latency (how many searches, fetch how many samples?).
- Reusable output: does the probe hand its candidate URLs to the routed tier (avoid re-searching)?
