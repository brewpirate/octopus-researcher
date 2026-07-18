# 11 · Flows · Retrieval (as built)

The **data-acquisition layer** of the research system: how a subject turns into
fetched, citable records. Companion to `Research Workflow.md` (the control layer
that *drives* this) — that pipeline depends only on the PORT documented here,
never on a concrete search engine. Claims are tagged `PROVEN` (verified this
session, receipt cited), `ACCEPTED-BET` (chosen, unproven), or `OPEN` (not built
yet).

**Through-line: retrieval is a swappable PORT.** The control layer names one
interface (`RetrievalProvider`); every concrete engine (Tavily today, the v1
KEEP layer later, a fixture in tests) is an ADAPTER behind it. Nothing above the
port knows which adapter answered. `PROVEN` — the interface and its registry are
the whole surface of `src/mastra/tools/retrieval.ts:15-35`.

## Port / adapter architecture — who implements what

The port is two async methods. The control layer imports the *type*; the
concrete adapters implement it; the registry hands one instance to the loop.

```mermaid
flowchart TB
  subgraph OURS["Our repo — the port + adapters we own"]
    PORT["RetrievalProvider (interface)<br/>search(query:string) => SearchResult[]<br/>fetch(url:string) => ResearchRecord"]
    TAV["createTavilyProvider(apiKey)<br/>retrieval.tavily.ts"]
    FIX["createFixtureProvider(mode)<br/>retrieval.fixture.ts — tests only"]
    WF["research-pass step<br/>research.workflow.ts"]
  end
  subgraph EXT["External service (not ours)"]
    TAPI["Tavily API<br/>client.search / client.extract"]
  end
  TAV -. implements .-> PORT
  FIX -. implements .-> PORT
  WF -->|"depends on the INTERFACE only"| PORT
  TAV -->|"query / url"| TAPI
  TAPI -->|"results / extracted markdown"| TAV
```

*The workflow edge into `PORT` is the load-bearing decoupling: `research-pass`
holds a `RetrievalProvider`, never a Tavily client. `PROVEN` — the interface has
exactly `search` + `fetch` (`retrieval.ts:15-18`); the Tavily adapter is a first-
party `@mastra/tavily` client with no v1 code (`retrieval.tavily.ts:22-23`); the
workflow types the provider as `RetrievalProvider`
(`research.workflow.ts:102-105`).*

## Provider selection — boot default, per-run override, fail-LOUD

Two ways an adapter reaches the loop, and one hard failure when neither is set.

```mermaid
flowchart TB
  BOOT["app boot — src/mastra/index.ts"] -->|"TAVILY_API_KEY present?"| KEY{"key set?"}
  KEY -->|yes| SET["setRetrievalProvider(<br/>createTavilyProvider(key))<br/>stores module-level default"]
  KEY -->|no| NONE["no default registered"]
  RUN["research-pass execute()"] --> CTX{"requestContext.get(<br/>'retrievalProvider')?"}
  CTX -->|"present (per-run inject)"| USE["use injected provider"]
  CTX -->|"absent"| DEF["getRetrievalProvider()<br/>= boot default"]
  SET -.-> DEF
  NONE -.-> DEF
  DEF --> CHK{"provider === null?"}
  CHK -->|yes| THROW["throw — 'Retrieval provider not configured…'<br/>(fail LOUD, #8)"]
  CHK -->|no| USE
```

*Precedence is per-run FIRST, boot default as fallback — the injected provider
wins so tests and per-run experiments never share a mutable global. `PROVEN` —
`requestContext.get('retrievalProvider') ?? getRetrievalProvider()`
(`research.workflow.ts:102-105`); boot default is registered only when the key
exists (`index.ts:53-55`); the registry starts `null` and `getRetrievalProvider`
THROWS rather than returning nothing when unset (`retrieval.ts:20,26-35`). The
throw is deliberate #8 fail-loud: no silent empty result when retrieval is
misconfigured (`retrieval.ts:11-13`).*

Boundary note: the boot default is app-level and **inert in tests** — the test
suite injects a fixture via `requestContext`, so the Tavily key path never runs
under test (`index.ts:52`).

## Data-shape flow — query → SearchResult[] → ResearchRecord

The two methods form a pipe: `search` discovers candidate URLs; `fetch` turns
one URL into a citable record. The shapes are central pipeline contracts in
`src/mastra/schemas/research.schema.ts`.

```mermaid
sequenceDiagram
  participant WF as research-pass (loop)
  participant P as RetrievalProvider
  participant SRC as engine (Tavily / fixture)

  WF->>P: search(subject: string)
  P->>SRC: query
  SRC-->>P: raw results
  P-->>WF: SearchResult[] { title, url, snippet }
  loop up to 2 NEW urls (skip seenUrls)
    WF->>P: fetch(url: string)
    P->>SRC: extract url
    SRC-->>P: page body / rows
    P-->>WF: ResearchRecord { url, title, snippet,<br/>content, fetched:true, rows[] }
  end
  Note over WF: append records → bump coverage → set stopReason
```

Fields that matter:

- **`SearchResult`** = `{ title, url, snippet }` — discovery only, never cited
  (`research.schema.ts:33-38`). The loop reads `url` to decide what to fetch and
  to skip already-seen URLs (`research.workflow.ts:110-114`).
- **`ResearchRecord.fetched`** = the citation-integrity guard (#8): a citation
  may only come from a record that was actually fetched + read. Both real
  adapters set `fetched: true` on a successful fetch
  (`retrieval.tavily.ts:50`, `retrieval.fixture.ts:77`); the schema comment makes
  this the field's whole reason to exist (`research.schema.ts:20-30`). `PROVEN`.
- **`ResearchRecord.rows`** = the tabular payload the code-gated aggregate counts.
  Tavily leaves it **empty** (prose/markdown only — a known limit), so count-
  shaped subjects get no code count from Tavily until the v1 #46 table
  extraction lands (`retrieval.tavily.ts:17-20,51`). The fixture *can* populate
  `rows` to exercise the aggregate (`retrieval.fixture.ts:53-70`). `PROVEN`.
- **`content`** = the fetched body the synthesizer reads; empty string on the
  `empty` fixture mode (`retrieval.fixture.ts:71`).

Fetch is fail-loud-but-resilient at the call site: a single unfetchable source
is caught + skipped (`console.warn`), never aborting the pass
(`research.workflow.ts:115-124`). The Tavily adapter itself THROWS on a failed
extract, which is what that try/catch catches (`retrieval.tavily.ts:38-44`).
`PROVEN`.

## Fixture modes — which termination path each drives

The fixture adapter is **not a shipped tool** — it exists so the code-owned loop
can be exercised without a live engine or model (`retrieval.fixture.ts:15-23`).
Each mode is a fixed `search`/`fetch` behavior that steers the loop to one
termination path (the loop's stop logic lives in `Research Workflow.md`).

| Mode | search returns | fetch rows | Loop outcome | Receipt |
|---|---|---|---|---|
| `normal` | 2 distinct URLs | none | `distinctSources ≥ 2` ⇒ `coverage-met` after 1 pass | `retrieval.fixture.ts:39-51` |
| `count` | 2 URLs | tabular (with a true full-row dup) | aggregate gate fires; dup dedups | `retrieval.fixture.ts:54-59` |
| `empty` | `[]` | — (content `''`) | 0 fetched ⇒ `no-progress`, honest-negative | `retrieval.fixture.ts:29,71` |
| `never-done` | 1 repeating URL | none | never converges ⇒ hits hard cap `MAX_ITERATIONS` | `retrieval.fixture.ts:30-38` |
| `same-name` | 2 URLs | 2 different "Alice" (distinct district) | aggregate counts distinct WHOLE rows, no collapse | `retrieval.fixture.ts:60-66` |
| `no-key` | 2 URLs | heterogeneous, no shared column | aggregate refuses (no key column) — fail loud, no fabrication | `retrieval.fixture.ts:67-69` |

`PROVEN` — mode → behavior read directly from the fixture source; the loop-side
consequences carry receipts in `Research Workflow.md`. `same-name` and `no-key`
specifically stress the aggregate step's name-collision safety and its refuse-
don't-fabricate rule.

## Boundaries — ours vs. external

- **Ours:** the port (`retrieval.ts`), both adapters, and the registry. The port
  shapes are framework-agnostic contracts — OUR data, independent of any provider
  (`research.schema.ts:12-14`).
- **External:** the **Tavily API** sits behind the Tavily adapter, the only code
  touching `client.search` / `client.extract` (`retrieval.tavily.ts:26,37`).
  Nothing above the port sees Tavily.
- **Injected:** the *choice* of adapter is injected per-run or defaulted at boot;
  the loop never constructs providers (`research.workflow.ts:102-105`).

## Open / follow-ups

- `OPEN` — the **v1 KEEP retrieval layer** (multi-provider search + tiered fetch +
  FlareSolverr CF-solve + #46 GFM table extraction) is the intended production
  adapter but is **not yet ported**; Tavily is a boundary-safe placeholder behind
  the same port (`retrieval.ts:9-13`, `retrieval.tavily.ts:13-20`). Dropping it in
  requires no control-layer change (that is the point of the port).
- `OPEN` — until table extraction lands, count-shaped subjects (eval rungs
  E3/E4) get **no code-computed count from Tavily** because `rows` stays empty —
  the exact baseline failure the eval ladder is built to expose
  (`retrieval.tavily.ts:17-20`). See `docs/10 Evaluation/Eval Pipeline.md`.
- `ACCEPTED-BET` — Tavily search params (`searchDepth: 'basic'`, `maxResults: 5`)
  are unproven defaults (`retrieval.tavily.ts:27-29`).

See also: `Research Workflow.md` (how the loop drives this port),
`Configuration.md` (provider order / keys), `Observability.md` (tracing the
fetch edges).
