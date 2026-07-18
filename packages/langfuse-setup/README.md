# langfuse-setup

Declarative, idempotent **Langfuse-as-code**: bring a Langfuse instance up from scratch
and reconcile its app-level resources — LLM connections, LLM-as-judge evaluators,
evaluation rules, and datasets — from a single typed manifest.

## Why this package exists

Langfuse's app state (which LLM connection the judges use, which evaluators exist, which
rules bind them to which dataset) normally lives **only in the running instance's
Postgres volume**. If you create those resources by hand through the UI or ad-hoc API
calls, they are invisible to version control and unreproducible: wipe the volume, or
stand up a second environment, and the entire judge layer has to be recreated from
memory.

This package makes that state **code**. You declare the desired state in a manifest; the
package reconciles a running Langfuse to match it. Re-running with an unchanged manifest
is a no-op. The rubric text, the model choice, the dataset-to-evaluator wiring — all of
it is now reviewable in a pull request and rebuildable with one command.

The split it enforces: **own the brain, rent the store.** Your scoring logic and
declared config live in your repo (tested, versioned); Langfuse stores traces/scores and
provides the comparison UI.

## Concepts

- **Manifest** — a TypeScript module that `export default`s a `Manifest`. It declares the
  desired connections, evaluators, rules, and datasets. Authored in TS (not JSON) because
  dataset seeders are functions; the declarative parts are validated with Zod.
- **Provision** — reconcile a running Langfuse to match the manifest. For each resource:
  create if missing, update if drifted, skip if already in sync.
- **Idempotent** — running `provision` twice with the same manifest changes nothing the
  second time (datasets re-upsert their items by stable id, which is content-idempotent).

## Layout

```
src/
  manifest.ts       Zod schema + defineManifest() (validates + checks cross-references)
  client.ts         paginating admin REST client (Basic auth)
  infra.ts          docker compose up + health-gate
  cli.ts            up | provision | setup | status
  reconcile/
    index.ts        provision() orchestrator
    connections.ts  upsert by provider
    evaluators.ts   create-or-new-version by name
    rules.ts        create-or-PATCH by name
    datasets.ts     ensure dataset + upsert items
    types.ts        Change record
infra/
  compose.yaml            the reusable full-stack template (web, worker, postgres,
                          clickhouse, redis, minio) — pinned + hardened (see below)
  clickhouse-analyzer.xml ClickHouse override the compose mounts
```

## Install

This is an npm-workspace package. From a repo whose root `package.json` has
`"workspaces": ["packages/*"]`, run `npm install` once to link it, then import by name:

```ts
import { defineManifest, provision, LangfuseAdminClient } from 'langfuse-setup'
```

## Commands

Run through the CLI (needs the target env vars — see below):

```
langfuse-setup up        --manifest <path>   # docker compose up + wait for health
langfuse-setup provision --manifest <path>   # reconcile app resources
langfuse-setup setup     --manifest <path>   # up, then provision (zero -> working)
langfuse-setup status    --manifest <path>   # read-only report of the running instance
```

The consuming repo typically wraps these as npm scripts that inject the env file, e.g.:

```json
"langfuse:setup": "tsx --env-file=.env packages/langfuse-setup/src/cli.ts setup --manifest src/eval/langfuse.manifest.ts"
```

## From-scratch bootstrap

`up`/`setup` run `docker compose up -d` against the manifest's `infra.composeFile`, then
poll the public health endpoint until ready. The shipped `infra/compose.yaml` reads the
`LANGFUSE_INIT_*` environment variables (org/project/user/keys) on first boot — set them
in your env file **before the first `up`** and Langfuse creates the org, project, and API
keys deterministically. No admin API is needed for the single-project case, and your
`LANGFUSE_PUBLIC_KEY` / `LANGFUSE_SECRET_KEY` will match what you seeded.

The template compose is **pinned and hardened** deliberately (both are load-bearing — see
the Decisions doc in the consuming repo):

- **ClickHouse image is pinned** and `clickhouse-analyzer.xml` forces the legacy query
  analyzer off (`enable_analyzer=0`). A newer ClickHouse's default analyzer mis-resolves a
  compound predicate Langfuse 3.x generates for the Scores page, returning HTTP 500. The
  pin + override keep the query shape Langfuse was built against.
- **`LANGFUSE_LLM_CONNECTION_WHITELISTED_HOST`** is set so the SSRF guard permits the
  LLM-connection base URL (e.g. `openrouter.ai`). Without it, self-hosted Langfuse rejects
  the judge's provider as a "Blocked IP".

## Manifest reference

```ts
import { defineManifest, type DatasetItem } from 'langfuse-setup'

export default defineManifest({
  // Optional. Defaults shown.
  infra: {
    composeFile: 'packages/langfuse-setup/infra/compose.yaml',
    envFile: '.env',                                    // optional
    healthUrl: 'http://127.0.0.1:3000/api/public/health',
    readyTimeoutMs: 180_000,
  },
  // Where provision connects. Env var NAMES, not values. Defaults shown.
  target: {
    baseUrlEnv: 'LANGFUSE_BASE_URL',
    publicKeyEnv: 'LANGFUSE_PUBLIC_KEY',
    secretKeyEnv: 'LANGFUSE_SECRET_KEY',
  },
  connections: [
    {
      provider: 'openrouter',        // stable id; the upsert key
      adapter: 'openai',             // openai | anthropic | azure | bedrock | google-*
      baseURL: 'https://openrouter.ai/api/v1',
      secretKeyEnv: 'OPENROUTER_API_KEY',  // env var holding the key — NEVER the literal
      customModels: ['openai/gpt-4.1-mini'],
      withDefaultModels: false,
    },
  ],
  evaluators: [
    {
      name: 'answer-quality',
      modelProvider: 'openrouter',   // must match a connection provider above
      model: 'openai/gpt-4.1-mini',
      dataType: 'NUMERIC',           // NUMERIC | BOOLEAN | CATEGORICAL
      prompt: 'Grade ... {{question}} ... {{answer}} ...',  // {{var}} -> variables
      reasoningDescription: 'One sentence justifying the score.',
      scoreDescription: 'Answer quality, 0 (poor) to 1 (excellent).',
    },
  ],
  rules: [
    {
      name: 'answer-quality-ladder',
      evaluator: 'answer-quality',   // ref to an evaluator name above
      target: 'experiment',          // experiment | observation
      datasetName: 'my/dataset',     // resolved to a dataset id for the filter
      enabled: true,
      sampling: 1,
      mapping: [                      // every {{var}} in the prompt, mapped exactly once
        { variable: 'question', source: 'input', jsonPath: '$.subject' },
        { variable: 'answer', source: 'output' },
      ],
    },
  ],
  datasets: [
    {
      name: 'my/dataset',
      description: 'Curated gate set.',
      items: (): DatasetItem[] => [
        { id: 'q1', input: { subject: '...' }, expectedOutput: { answer: '...' }, metadata: {} },
      ],
    },
  ],
})
```

`defineManifest` validates the declarative parts and fails loudly on a dangling reference
(a rule pointing at a missing evaluator, an evaluator pointing at a missing connection
provider, or an experiment rule with no `datasetName`) — a config mistake surfaces at
load time, not as a confusing runtime error.

## Reconcile semantics (per resource)

| Resource | Match key | Create | Update | Skip when |
|----------|-----------|--------|--------|-----------|
| connection | `provider` | PUT | PUT (re-push) | non-secret config matches |
| evaluator | `name` | POST | POST (new **version**) | prompt + output + model match |
| rule | `name` | POST | PATCH | target/evaluator/sampling/filter/mapping match |
| dataset | `name` | createDataset | item upsert by id | (items always re-upserted) |

- **Connections** upsert by provider. The API exposes only a masked key, so a *pure
  secret rotation is not detectable as drift* — change any other field (or delete the
  connection) to force a re-push. Any non-secret change re-sends the full config + key.
- **Evaluators** are versioned by name in Langfuse. A drifted evaluator becomes a **new
  version** (old runs keep their version); an unchanged one is left alone (no gratuitous
  bump).
- **Rules** create when missing, PATCH when drifted. Experiment rules filter by dataset
  **id**, so their dataset must exist first — `provision` reconciles datasets before
  rules.
- **Datasets** re-upsert every item on each run (idempotent by stable `id`). Keep manifest
  datasets to curated sets; large sampling pools belong in dedicated on-demand seed
  scripts, not in every provision.

## API path quirk

Langfuse's evaluator/rule endpoints are its **`unstable` API**, and the create and read
routes differ (verified against a live 3.x instance):

- read: `GET /unstable/evaluators`, `GET /unstable/evaluation-rules`
- create: `POST /unstable-evaluators`, `POST /unstable-evaluation-rules`
- update rule: `PATCH /unstable/evaluation-rules/{id}`

`client.ts` documents this; the hyphen/slash split is intentional, not a typo.

## Programmatic use

```ts
import { LangfuseAdminClient, provision } from 'langfuse-setup'
import manifest from './my.manifest.ts'

const client = new LangfuseAdminClient({
  baseUrl: process.env.LANGFUSE_BASE_URL!,
  publicKey: process.env.LANGFUSE_PUBLIC_KEY!,
  secretKey: process.env.LANGFUSE_SECRET_KEY!,
})
const changes = await provision(client, manifest)   // Change[] — created/updated/skipped
```

## Caveats and limitations

- **`unstable` API.** Evaluators/rules ride Langfuse's unstable endpoints; a Langfuse
  upgrade may shift their shape. The paths and payloads are pinned in `client.ts` with
  comments — re-verify after upgrading Langfuse.
- **Secret rotation** isn't auto-detected (see connection semantics above).
- **`createDataset` is not idempotent** server-side; the reconcile swallows the
  already-exists error and relies on item-level upsert, which is.
- **Clean-volume boot** (`docker compose down -v` then `setup`) recreates everything from
  the manifest + `LANGFUSE_INIT_*`, but destroys existing traces/scores. Datasets/config
  come back from code; run history does not.
