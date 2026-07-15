# Reference · Mastra `template-browser-agent` (analysis, main @ 2026-07)

Mastra's browser-automation agent, read against our design. Source: `github.com/mastra-ai/mastra/templates/template-browser-agent`. **Not our code** — and a **different use case** (interactive browsing, not fetch-and-read research).

## What it is
A single agent that **drives a live browser** via `@mastra/agent-browser` (Playwright + snapshot / refs). `AgentBrowser({ headless, cdpUrl, scope, profile, excludeTools })` passed to the agent auto-wires `browser_goto` / `snapshot` / `click` / `type` / `scroll` / `screenshot` / `evaluate` …, plus `web_search` (provider built-in) as a no-browser fallback. `maxSteps:100`, `Memory({ lastMessages:10 })`, LibSQL(Turso), Observability + `SensitiveDataFilter`.

## Model of operation (snapshot-driven)
Instruction discipline: **snapshot before every interaction** (refs go stale), **one action at a time → re-snapshot**, verify before reporting. Elements addressed by **accessibility-tree ref ids** (`[ref=12]`), not CSS selectors.

## Relevance to our design (facts, not decided)
- **Different job — interactive browsing, not our fetch+read.** Our gather layer is **FlareSolverr + got-scraping** (fetch a page → parse content); we don't click / fill / paginate. AgentBrowser is **overkill for research** and much heavier (a full browser loop per page).
- **But: a fallback for interaction-gated pages.** Login walls, JS pagination, form-gated content our `fetch_url` can't reach. AgentBrowser (or a `BROWSER_CDP_URL` remote browser) is the option *if* a source needs interaction — not the default.
- **`BROWSER_CDP_URL` ≈ our FlareSolverr-as-service.** Same shape: a remote browser endpoint (Browserbase / Browserless / hosted Chrome) instead of a local launch. Validates the remote-browser topology we already run for Cloudflare bypass.
- **Disciplines that validate ours:** "**stop on blockers** (CAPTCHA / login / paywall / bot detection) — don't retry endlessly" = anti-loop (on trial); "**never report data you haven't verified**" + "**cite URLs**" = verify + cited-report requirement.
- **Looser caps than ours:** `maxSteps:100` (interactive agent) vs a tight tool budget + hard cap (the `10 Evaluation` safety floor + an on-trial quota).
- **`web_search` = provider built-in** (`openai.tools.webSearch`) — another hosted-search option (with Tavily / Exa), against our local-first SearXNG default (D6).

## Citations
`github.com/mastra-ai/mastra/templates/template-browser-agent` (`src/mastra/agents/browser-agent.ts`, `index.ts`; main @ 2026-07). *(Read from source.)*
