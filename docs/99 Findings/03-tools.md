# 03 · Tools (staging/reference)

> Tool *implementations* carry over from v1 (proven — see `code-inventory.md`). *Assignment* to roles/tiers and *invocation model* are the design work.

## Inventory (carried from v1 — `PROVEN`)
| Tool | Backing (v1) | Notes |
|---|---|---|
| `web_search` | `lib/search.ts` + providers | Returns titles + URLs + **snippets** — snippets are why the model under-fetches |
| `fetch_url` | `lib/fetch.ts` (+ `browser-fetch` CF-solve, `unpdf`) | Tiered; solves Cloudflare; PDF-capable |
| extraction | `lib/html-to-markdown.ts` | #46 table-aware → GFM; a code step, not a model tool |
| `aggregate_records` | `lib/aggregate-records.ts` | Deterministic dedup/count over recorded tables |
| `think_tool` | v1 | Reflection scratchpad |

## Invocation model — the core lesson (`PROVEN`)
**Data-shaping tools must be code-driven, not agent-invoked.** `aggregate_records` was a MUST in the prompt AND available — called **0 times**. Leaving "compute the count" to model discretion does not work.

| Tool | Invocation (proposed) | Why |
|---|---|---|
| `web_search`, `fetch_url`, `think_tool` | agent-invoked | genuine judgment (what to search/fetch) |
| extraction | **code-driven** | mechanical; auto on every fetch |
| `aggregate_records` | **code-driven / code-gated** | model supplies key+filter (judgment); code runs + feeds synthesizer |
| findability probe (triage) | **code-driven** | reasoning about findability failed; probing works |

## Assignment by tier (proposed, `HYPOTHESIS`)
- **Tier 1:** web_search, fetch_url (light), summarize.
- **Tier 2:** + extraction (auto), aggregate (code-gated), analyzer delegation.
- **Tier 3:** full set + sub-agent dispatch.
