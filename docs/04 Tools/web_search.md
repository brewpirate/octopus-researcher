# Tool · web_search

> Status: impl `PROVEN`; usage-shape `OPEN`.

## Summary
Find candidate sources for a subject/angle. Returns titles + URLs + **snippets**.

## Invocation model
`agent-invoked` — genuine judgment (what to search for).

## Inputs → Outputs
- **In:** `{ query, maxResults }`
- **Out:** ranked results `[{ title, url, snippet }]`

## Used by
Triager (as the findability probe), Tier-1 Researcher, Searcher (T2), Supervisor sub-agents.

## Backing
`lib/search.ts` + `search-providers/*` (tavily/brave/searxng/ddg), rotation + fallback. `PROVEN` — returns usable results with snippets.

## Failure modes & fail-loud
- **Snippet reliance — two-sided, do NOT over-correct.** Snippets are the **Tier-1 asset**: the Silvan win (1 search, 0 fetch, *correct answer*) is the fast path, and its `sourceCount:0` was cosmetic metadata, not a wrong result. The gap is relying on a snippet for a **material claim** without fetching (citing a URL never read). Fix = **tier-dependent fetch-verification for material claims** (flag snippet-sourced cites as *unverified*), **not** blanket snippet suppression — suppression would kill the Tier-1 fast path.
- **Over-search loop** (v1: 20–40 searches : ~2 fetches) — bound + trace-assert the fetch:search ratio.

## Open questions
- Citation integrity vs the fast path: require fetch-verification for *material claims* (mark snippet-only cites unverified), tier-dependent — settle the exact rule in `02 Workflows`, not via blunt snippet suppression.
- Provider set for v2 (carry v1's rotation?).
