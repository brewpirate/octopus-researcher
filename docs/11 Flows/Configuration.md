# 11 · Flows · Configuration (as built)

The **knob layer** of the system: how a pair of committed + local TOML files becomes
the one validated, frozen `Config` object every other subsystem reads. Companion to
`Research Workflow.md` (which consumes the loop/task knobs) and `Retrieval.md` (which
consumes `[search]`); this doc is the *as-built* load → validate → resolve data flow,
with receipts. Claims are tagged `PROVEN` (read the code this session, receipt cited),
`ACCEPTED-BET` (chosen, unproven), or `OPEN`.

**Through-line: trusted config in the repo, secrets in the environment.** The TOML files
carry only tunable, shareable values and the *names* of the env vars that hold secrets;
the secret values themselves live in `.env` and are read from `process.env` only at the
moment a model is built. `PROVEN` — the module header states this contract explicitly
(`src/config.ts:1-11`, esp. `:8-10`).

## Two-stage flow — file I/O, then a pure schema

Two files, two jobs: `config.ts` does all file I/O (find, read, merge) and model resolution;
`config-schema.ts` is a pure Zod contract with **no I/O**, so it can be unit-tested against
crafted objects without touching real TOML or the model SDK (`PROVEN` — `src/config-schema.ts:1-11`).

```mermaid
flowchart TB
  subgraph FS["Trusted repo files (committed / gitignored, NO secrets)"]
    D["config.defaults.toml"]
    L["config.local.toml (optional)"]
  end
  subgraph LOADER["src/config.ts — file I/O + resolution"]
    FIND["findConfigDir()<br/>walk up for defaults"]
    PARSE["loadTomlFile()<br/>smol-toml parse"]
    MERGE["deepMerge(defaults, local)<br/>-> raw merged object"]
    CALL["parseConfig(merged, label)"]
  end
  subgraph SCHEMA["src/config-schema.ts — pure Zod, no I/O"]
    ZOD["configSchema.safeParse"]
  end
  ENV["process.env (.env)<br/>SECRET VALUES"]

  D -->|raw TOML text| PARSE
  L -->|raw TOML text| PARSE
  FIND --> PARSE
  PARSE -->|Record&lt;string,unknown&gt;| MERGE
  MERGE -->|raw merged object| CALL
  CALL --> ZOD
  ZOD -->|"typed Config (frozen at module init)"| OUT["export const config: Config"]
  OUT -.->|apiKeyEnv NAMES only| ENV
  ENV -.->|secret value, resolution-time only| BUILD["buildProviderModel()"]
```

*Boundary: everything left of `process.env` is trusted, committed-or-local config with
no secrets. The dotted edges are the ONLY place a secret enters — at model build time,
keyed by a name the config supplied. `PROVEN` — `loadConfig` at `src/config.ts:96-108`;
`config` is loaded once at module init (`src/config.ts:111`).*

### Load pipeline — finding and layering the files (`PROVEN`)

1. **Find the directory.** `findConfigDir()` honors `DEEP_RESEARCH_CONFIG_DIR` if set,
   otherwise walks UP from `process.cwd()` until it finds `config.defaults.toml`, else throws
   at the filesystem root (`src/config.ts:70-89`). The walk lets both `tsx` (cwd = repo root)
   and `mastra dev`/`start` (cwd = `.mastra/output`, still under the repo) find the committed
   defaults (`src/config.ts:64-68`).
2. **Read + parse.** Each file is parsed with `smol-toml`'s `parse` into a plain
   `Record<string, unknown>` (`src/config.ts:15,91-93`).
3. **Layer.** Defaults always load; `config.local.toml` loads ONLY if it exists, then
   `deepMerge(defaults, local)` merges local over defaults — plain objects merge recursively,
   any other value (arrays, scalars) is REPLACED wholesale (`src/config.ts:46-62,101-103`). So
   local need only list keys it changes (e.g. `loop.maxResearchIterations = 2` while the rest of
   `[loop]` survives, `config.local.toml:55-56` over `config.defaults.toml:13-19`); because arrays
   replace, a `providerOrder`/`tasks.*` list in local fully supersedes the default (not element-wise).
4. **Validate.** The merged object plus a `sourceLabel` (either `config.defaults.toml` or
   `config.defaults.toml + config.local.toml`) is handed to `parseConfig`
   (`src/config.ts:104-107`).

## Validation + resolution — raw object → typed `Config`

`parseConfig` runs `configSchema.safeParse`; on success it returns the typed `Config`, on
failure it throws an error listing EVERY problem with its dotted path, so a bad TOML edit
says exactly what and where (`src/config-schema.ts:332-341`). Tightness comes from
`.strict()` on every object (an unknown/misspelled key is a hard error), a discriminated
union on provider `kind`, and a `superRefine` for cross-references
(`src/config-schema.ts:1-11,276`).

```mermaid
flowchart LR
  RAW["raw merged object"] --> SP["configSchema.safeParse"]
  SP -->|success| OK["Config (z.infer)<br/>src/config-schema.ts:325"]
  SP -->|"failure: issues[]"| ERR["throw: path + message per issue<br/>src/config-schema.ts:337-340"]
  OK --> RES["resolution helpers (config.ts)"]
  RES --> CHAIN["resolveModelChain(task)<br/>MastraModel | ModelWithRetries[]"]
  RES --> PRIM["primaryProvider(task)"]
  RES --> RPT["resolveReportProfile(name?)"]
```

### The key schemas and their inferred types (`PROVEN`)

| Schema | Shape | Inferred type | Receipt |
|---|---|---|---|
| `providerSchema` | discriminated union on `kind`: `openai-compatible` (`baseUrl`+`model`+`apiKeyEnv`), `router` (`provider`+`model`+`apiKeyEnv`), `claude-sdk` (`model?`) | `ProviderDefinition` | `:53-87` |
| `taskChainSchema` | non-empty `string[]` of provider names, primary first | (inline) | `:90-92` |
| `searchProviderCredentialSchema` | `{ apiKeyEnv? , baseUrl? }`, refined: exactly one required | (inline) | `:134-149` |
| `reportProfileSchema` | `{ description?, sections[], instructions }` | `ReportProfile` | `:115-124` |
| `configSchema` | the whole tree (`paths`, `providers`, `tasks`, `loop`, `logging`, `quotas`, `search`, `fallback`, `fetch`, `reports`) | `Config` | `:151-325` |

Notable wiring: `logging` uses `.prefault({})` so an omitted `[logging]` is still parsed
through the sub-schema and each field gets its default (`src/config-schema.ts:193-213`);
`search.providers` is a `partialRecord` keyed by `SEARCH_PROVIDER_IDS`, so only known ids are
valid and each is optional (`src/config-schema.ts:227-232`).

### The provider chain and search-provider order

Two independent orderings resolve here. `MODEL_TASKS` are `searcher / analyzer /
evaluator / synthesizer`, plus the agent-backed `judge` = `ALL_TASKS`
(`src/config-schema.ts:15-25`). Each task names a **fallback chain** (primary first):

- `resolveModelChain(task)` returns a single `MastraModel` when the chain has one provider,
  or a `ModelWithRetries[]` when it has several; Mastra tries them in order, advancing on
  error/quota, with `maxRetries` from `config.fallback.maxRetries`
  (`src/config.ts:182-193`; local sets chains like `analyzer = ["umans", "local-qwen"]`,
  `config.local.toml:46-50`).
- `primaryProvider(task)` returns `chain[0]` — the name + definition (`src/config.ts:196-202`).

The `superRefine` enforces referential integrity across these: every provider a task names
MUST exist in `[providers]`, and a `claude-sdk` provider may back ONLY `judge`
(`src/config-schema.ts:277-297`; the judge-only `claude-sub` at `config.local.toml:39-41,50`).

Search-provider order is separate: `search.providerOrder` is an array constrained to
`SEARCH_PROVIDER_IDS` = `tavily / brave / searxng / ddg` — the only valid ids, each matching
a provider in `lib/search-providers/`, so a typo is a load-time error, not a silent no-op
(`src/config-schema.ts:37-43,217`; default order `config.defaults.toml:34`). See `Retrieval.md`
for how the dispatcher walks this order.

## Secret handling — names in config, values in `.env`

This is the load-bearing boundary. The schema stores env-var **NAMES**, never secret
values. A model-backed provider carries `apiKeyEnv` (a string that must NAME an env var,
min length 1) — the actual key is read from `process.env` only when a model handle is built:

```mermaid
sequenceDiagram
  participant CFG as Config (apiKeyEnv = "TAVILY_API_KEY")
  participant BUILD as buildProviderModel(name)
  participant ENV as process.env (.env)
  participant MODEL as MastraModel handle

  BUILD->>CFG: getProvider(name)
  Note over BUILD: router kind -> requireEnv(apiKeyEnv)<br/>(fail fast if missing)
  Note over BUILD: openai-compatible -> read process.env[apiKeyEnv]
  BUILD->>ENV: read value by NAME
  ENV-->>BUILD: secret value (or throw if required + missing)
  BUILD-->>MODEL: model handle (secret never stored on Config)
```

`PROVEN` receipts:
- Provider schemas require `apiKeyEnv` to name an env var ("apiKeyEnv must name an env var
  (not the key)") (`src/config-schema.ts:58-60,69-71`).
- `buildProviderModel` reads the key at build time: `router` calls `requireEnv(apiKeyEnv)` (fails
  fast, not deep in a call); `openai-compatible` reads `process.env[apiKeyEnv]` directly
  (`src/config.ts:151-170`); `requireEnv` throws "Missing env var … (referenced by a provider's
  apiKeyEnv)" (`src/config.ts:126-134`).
- `claude-sdk` has NO `apiKeyEnv` — it authenticates via `CLAUDE_CODE_OAUTH_TOKEN` in `.env`, has
  no model handle, and `buildProviderModel` throws for it (`src/config-schema.ts:75-80`;
  `src/config.ts:153-157`; `config.local.toml:39-41`).

**The one exception: searxng.** Its credential is a non-secret base URL, so
`[search.providers.searxng]` may carry `baseUrl` inline; the `superRefine` REJECTS an inline
`baseUrl` for any other provider id, holding the secret-in-`.env` boundary
(`src/config-schema.ts:45-51,146-149,298-314`). Live config wires the secret by name
(`[search.providers.tavily] apiKeyEnv = "TAVILY_API_KEY"`) and leaves searxng's URL commented
out (`config.local.toml:58-67`).

## Boundaries — ours vs. injected

- **Trusted config (ours):** `config.defaults.toml` (committed) + `config.local.toml` (gitignored).
  Neither holds a secret — both are shareable (`src/config.ts:4-6`; `config.defaults.toml:1-7`,
  `config.local.toml:1-5`).
- **Secrets (injected):** every credential lives in `.env`, entering only through `process.env`
  keyed by an `apiKeyEnv`/token NAME the config supplies. Config never holds the value.
- **`config` is a singleton frozen at module init** (`src/config.ts:111`) — boot-time load, not
  per-request. A bad edit fails the process at startup with a path-listed error.

## Open / follow-ups

- `ACCEPTED-BET` — the committed defaults ship ONE minimal `openai-compatible` provider named
  `local` plus all-`local` task chains so the defaults validate standalone; a real deployment is
  expected to override the registry and task assignment in `config.local.toml`
  (`config.defaults.toml:79-92`; live overrides `config.local.toml:7-50`).
- `ACCEPTED-BET` — loop caps, `maxResults`, and `fallback.maxRetries` are unproven tuning
  defaults; calibrate against the eval ladder (`config.defaults.toml:13-19,35,43`). See
  `docs/10 Evaluation/Eval Pipeline.md`.
- `OPEN` — no runtime reload: config changes require a process restart (loaded once at
  `src/config.ts:111`); no watch/hot-reload path exists.

*Related: `Research Workflow.md` (consumes loop + task knobs), `Retrieval.md` (consumes
`[search]` order + credentials), `Observability.md` (consumes `[logging]`),
`Benchmark Dashboard.md`.*
