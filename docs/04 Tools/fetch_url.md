# Tool · fetch_url

> Status: impl `PROVEN`.

## Summary
Download a page and turn it into a Record. Tiered: tier-1 plain HTTP → tier-2 Cloudflare-solve (FlareSolverr) on challenge; PDFs via `unpdf`.

## Invocation model
`agent-invoked` for the fetch decision (which URL) + **`code-driven`** for extraction immediately after (never the model's choice).

## Inputs → Outputs
- **In:** `{ url }`
- **Out:** a **Record** `{ url, title, extractedData/markdown, fetchedAt, tier, outcome }`

## Used by
Triager (sample fetch in the findability probe), Tier-1 Researcher, Searcher (T2), sub-agents.

## Backing
`lib/fetch.ts` + `lib/browser-fetch.ts` (FlareSolverr) + `unpdf`. `PROVEN` — SB355 roll-call: tier-1 403 → tier-2 `ok`, 5775-char markdown; FlareSolverr solves LegiScan CF challenges.

## Failure modes & fail-loud
- **Dishonest `ok`:** tier-2 returned `outcome: ok` with an empty/undefined status once (`ok undefined`) — the outcome classifier must be honest (thin/blocked ≠ ok), or downstream silently trusts nothing.
- Blocked/thin content that proceeds silently → classify (`block-interstitial`/`thin-content`) and surface.

## Open questions
- Keep the tier-2 FlareSolverr dependency (self-hosted) or a managed solver?
- Extraction coupling: fetch always auto-extracts, or is extraction a separate code step?
