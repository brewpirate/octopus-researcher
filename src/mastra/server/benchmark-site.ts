import { spawn } from 'node:child_process'
import { appendFileSync, existsSync, openSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { registerApiRoute } from '@mastra/core/server'

/**
 * Dev benchmark dashboard (docs D8 / D11 · see `10 Evaluation/Eval Pipeline.md`).
 *
 * Two jobs, matching the eval pipeline's split:
 *  - FIRE an eval run — spawn the `src/eval/experiment.ts` harness (the Scores-via-SDK path)
 *    as a detached child process, because a run takes minutes (live research per item).
 *    The dashboard returns immediately; results show up in the run list as they land.
 *  - SEE run results — read them back from Langfuse (the store): the dataset-runs API for
 *    the list, and scores (grouped by `datasetRunId`) for per-run + per-rung aggregates.
 *    Deep detail deep-links into Langfuse rather than re-rendering its trace views (D8:
 *    align, don't duplicate).
 *
 * Dev-only. HTMX + Alpine over Mastra's Hono server; no build step (CDN script tags).
 * The workflow itself is NOT run here — only the harness is launched and Langfuse is read.
 *
 * @see docs/11 Flows/Benchmark Dashboard.md — the route map, the traceId score
 * join, and the run-trigger spawn diagrams.
 */

const LANGFUSE_URL: string = (
  process.env.LANGFUSE_BASE_URL ?? 'http://localhost:3000'
).replace(/\/+$/, '')

// The datasets the launcher offers. Kept explicit (not fetched) so the launch form can
// only fire runs against known datasets — an allowlist, since the value becomes a spawn arg.
const KNOWN_DATASETS = ['octopus/eval-ladder', 'octopus/simpleqa'] as const
type KnownDataset = (typeof KNOWN_DATASETS)[number]
const DEFAULT_DATASET: KnownDataset = 'octopus/eval-ladder'

function isKnownDataset(value: string): value is KnownDataset {
  return (KNOWN_DATASETS as readonly string[]).includes(value)
}

// --- Langfuse read client -------------------------------------------------------------
// Basic-auth REST reads against the same self-hosted instance the harness writes to.

interface DatasetRun {
  id: string
  name: string
  description: string | null
  metadata: Record<string, unknown> | null
  datasetId: string
  createdAt: string
  datasetName: string
}

interface DatasetRunItem {
  datasetItemId: string
  traceId: string | null
  datasetRunId: string
}

interface Score {
  name: string
  value: number | null
  stringValue: string | null
  comment: string | null
  datasetRunId: string | null
  traceId: string | null
}

function langfuseAuthHeader(): string {
  const publicKey = process.env.LANGFUSE_PUBLIC_KEY ?? ''
  const secretKey = process.env.LANGFUSE_SECRET_KEY ?? ''
  return `Basic ${Buffer.from(`${publicKey}:${secretKey}`).toString('base64')}`
}

async function langfuseGet<T>(path: string): Promise<T> {
  const response = await fetch(`${LANGFUSE_URL}/api/public${path}`, {
    headers: { Authorization: langfuseAuthHeader() },
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) {
    throw new Error(`Langfuse GET ${path} -> ${response.status}`)
  }
  return (await response.json()) as T
}

let cachedProjectId: string | null = null

/** The project id is only needed to build Langfuse UI deep-links; fetch once and cache. */
async function projectId(): Promise<string | null> {
  if (cachedProjectId !== null) return cachedProjectId
  try {
    const result = await langfuseGet<{ data: Array<{ id: string }> }>(
      '/projects',
    )
    cachedProjectId = result.data[0]?.id ?? null
  } catch {
    cachedProjectId = null
  }
  return cachedProjectId
}

async function fetchRuns(dataset: KnownDataset): Promise<DatasetRun[]> {
  const encoded = encodeURIComponent(dataset)
  const result = await langfuseGet<{ data: DatasetRun[] }>(
    `/datasets/${encoded}/runs?limit=15`,
  )
  return result.data
}

async function fetchRunDetail(
  dataset: KnownDataset,
  runName: string,
): Promise<DatasetRun & { datasetRunItems: DatasetRunItem[] }> {
  const encoded = encodeURIComponent(dataset)
  return langfuseGet(`/datasets/${encoded}/runs/${encodeURIComponent(runName)}`)
}

/** Recent scores across the project, paged. Scores carry a `traceId` (no datasetRunId),
 *  so the caller indexes them by trace and joins via each run's items. Bounded window. */
async function fetchRecentScores(maxPages = 10): Promise<Score[]> {
  const all: Score[] = []
  for (let page = 1; page <= maxPages; page++) {
    const result = await langfuseGet<{
      data: Score[]
      meta?: { totalPages?: number }
    }>(`/v2/scores?limit=100&page=${page}`)
    all.push(...result.data)
    const totalPages = result.meta?.totalPages ?? page
    if (result.data.length < 100 || page >= totalPages) break
  }
  return all
}

/** All scores for one trace — the authoritative per-item lookup for run detail
 *  (unbounded by the recent-scores window, so it is correct for old runs too). */
async function fetchScoresByTrace(traceId: string): Promise<Score[]> {
  const result = await langfuseGet<{ data: Score[] }>(
    `/v2/scores?traceId=${encodeURIComponent(traceId)}&limit=100`,
  )
  return result.data
}

// --- Aggregation ----------------------------------------------------------------------

interface RunAggregate {
  count: number
  scored: number
  means: Map<string, number>
}

const mean = (xs: readonly number[]): number =>
  xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length

/** Scores link to a run through its items' trace ids (they carry no datasetRunId), so
 *  index the fetched scores by traceId and join via the run's items. */
function indexScoresByTrace(scores: readonly Score[]): Map<string, Score[]> {
  const index = new Map<string, Score[]>()
  for (const score of scores) {
    if (score.traceId === null) continue
    const bucket = index.get(score.traceId)
    if (bucket === undefined) index.set(score.traceId, [score])
    else bucket.push(score)
  }
  return index
}

/** Average each score name across a run's items, using the trace->scores index. */
function aggregateRun(
  items: readonly DatasetRunItem[],
  scoresByTrace: Map<string, Score[]>,
): RunAggregate {
  const valuesByName = new Map<string, number[]>()
  let scored = 0
  for (const item of items) {
    if (item.traceId === null) continue
    const itemScores = scoresByTrace.get(item.traceId)
    if (itemScores === undefined) continue
    scored += 1
    for (const score of itemScores) {
      if (typeof score.value !== 'number') continue
      const list = valuesByName.get(score.name)
      if (list === undefined) valuesByName.set(score.name, [score.value])
      else list.push(score.value)
    }
  }
  const means = new Map<string, number>()
  for (const [name, values] of valuesByName) means.set(name, mean(values))
  return { count: items.length, scored, means }
}

// --- HTML rendering -------------------------------------------------------------------

function esc(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function pct(value: number): string {
  return `${Math.round(value * 100)}%`
}

/** Color-scale a 0–1 score red→amber→green so the eval gradient reads at a glance
 *  (the table's functional signature) — layered on top of the daisyUI theme. */
function scoreColor(value: number): string {
  const clamped = Math.max(0, Math.min(1, value))
  const hue = Math.round(clamped * 130)
  return `background:hsl(${hue} 42% 17%);color:hsl(${hue} 72% 74%)`
}

function scoreCell(value: number, display: string): string {
  return `<td class="text-right font-mono" style="${scoreColor(value)}">${display}</td>`
}

// The score names the dashboard surfaces as columns, in display order.
const SCORE_COLUMNS: ReadonlyArray<{ name: string; label: string }> = [
  { name: 'accuracy', label: 'acc' },
  { name: 'invariants_clean', label: 'inv' },
  { name: 'octopus-answer-quality-ladder', label: 'quality' },
  { name: 'octopus-faithfulness-ladder', label: 'faith' },
  { name: 'octopus-context-relevance-ladder', label: 'context' },
]

const EMPTY_CELL = '<td class="text-right opacity-40">—</td>'

function meanCell(means: Map<string, number>, name: string): string {
  const value = means.get(name)
  return value === undefined ? EMPTY_CELL : scoreCell(value, pct(value))
}

function runRow(run: DatasetRun, aggregate: RunAggregate | undefined): string {
  const when = run.createdAt.replace('T', ' ').slice(0, 19)
  const model =
    run.metadata && typeof run.metadata.synthesizerModel === 'string'
      ? run.metadata.synthesizerModel
      : '—'
  const items = aggregate?.count ?? 0
  const target = encodeURIComponent(run.datasetName ?? DEFAULT_DATASET)
  const cells = SCORE_COLUMNS.map(({ name }) =>
    aggregate === undefined ? EMPTY_CELL : meanCell(aggregate.means, name),
  ).join('')
  return `<tr class="hover">
<td><a class="link link-primary font-mono text-sm" hx-get="/bench/runs/${encodeURIComponent(run.name)}?dataset=${target}" hx-target="#detail" hx-swap="innerHTML" href="#">${esc(run.name)}</a><div class="text-xs opacity-60 mt-0.5">${esc(when)} · ${esc(model)} · ${items} items</div></td>
${cells}
</tr>`
}

function runsTable(
  runs: readonly DatasetRun[],
  aggregates: Map<string, RunAggregate>,
): string {
  if (runs.length === 0)
    return '<p class="opacity-60 text-sm">No runs yet — fire one above.</p>'
  const head = SCORE_COLUMNS.map(
    (column) => `<th class="text-right">${esc(column.label)}</th>`,
  ).join('')
  const rows = runs.map((run) => runRow(run, aggregates.get(run.id))).join('')
  return `<div class="overflow-x-auto"><table class="table table-sm table-zebra">
<thead><tr><th>Run</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>`
}

/** Styling is DaisyUI + Tailwind loaded from CDN (no build step) — deliberate for this
 *  DEV-ONLY tool: it keeps D11's no-build promise and needs no React. Tailwind's browser
 *  CDN is a runtime compiler ("not for production"), which is fine here. A real Tailwind
 *  build is planned for LATER, not now (see Decisions D16); when it lands, swap these CDN
 *  tags for built CSS. */
function layout(body: string): string {
  return `<!doctype html><html lang="en" data-theme="mocha"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Octopus — Dev Benchmark</title>
<link href="https://cdn.jsdelivr.net/npm/daisyui@5" rel="stylesheet" type="text/css">
<link href="https://cdn.jsdelivr.net/npm/@catppuccin/daisyui@2/mocha.css" rel="stylesheet" type="text/css">
<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>
<script src="https://unpkg.com/htmx.org@2.0.4"></script>
<script defer src="https://unpkg.com/alpinejs@3.14.8/dist/cdn.min.js"></script>
</head>
<body class="bg-base-100 text-base-content">
<div class="max-w-5xl mx-auto px-5 py-8">${body}</div>
</body></html>`
}

function datasetOptions(): string {
  return KNOWN_DATASETS.map(
    (name) =>
      `<option value="${esc(name)}"${name === DEFAULT_DATASET ? ' selected' : ''}>${esc(name)}</option>`,
  ).join('')
}

function field(label: string, control: string): string {
  return `<label class="flex flex-col gap-1"><span class="text-xs uppercase tracking-wide opacity-60">${label}</span>${control}</label>`
}

function page(): string {
  return layout(`<header class="flex items-baseline gap-3 border-b border-base-300 pb-4 mb-6">
  <h1 class="text-xl font-semibold">🐙 Octopus</h1>
  <span class="text-sm opacity-60">Eval Benchmark · scores read from Langfuse</span>
</header>
<div class="card bg-base-200 border border-base-300" x-data>
  <div class="card-body gap-3">
    <h2 class="text-xs uppercase tracking-wide opacity-60 font-semibold">Fire an eval run</h2>
    <form class="flex flex-wrap items-end gap-3" hx-post="/bench/eval" hx-target="#launch-result" hx-swap="innerHTML" hx-disabled-elt="find button">
      ${field('Dataset', `<select name="dataset" class="select select-sm font-mono">${datasetOptions()}</select>`)}
      ${field('Sample', '<input name="sample" type="number" min="1" placeholder="all" class="input input-sm w-24 font-mono">')}
      ${field('Seed', '<input name="seed" type="number" min="1" value="42" class="input input-sm w-24 font-mono">')}
      ${field('Runs', '<input name="runs" type="number" min="1" value="1" class="input input-sm w-20 font-mono">')}
      <button type="submit" class="btn btn-primary btn-sm">Run evals</button>
    </form>
    <div id="launch-result"></div>
    <p class="text-xs opacity-60">Sampled runs record deterministic scores only — the LLM judges fire on whole-dataset runs. Leave sample empty to run the whole set.</p>
  </div>
</div>

<h2 class="text-xs uppercase tracking-wide opacity-60 font-semibold mt-8 mb-2">Runs</h2>
<div class="join mb-3">
  <button class="btn btn-sm join-item" hx-get="/bench/runs?dataset=octopus/eval-ladder" hx-target="#runs" hx-swap="innerHTML">eval-ladder</button>
  <button class="btn btn-sm join-item" hx-get="/bench/runs?dataset=octopus/simpleqa" hx-target="#runs" hx-swap="innerHTML">simpleqa</button>
</div>
<div id="runs" hx-get="/bench/runs?dataset=octopus/eval-ladder" hx-trigger="load, every 15s"><span class="loading loading-dots loading-sm"></span></div>
<div id="detail" class="mt-4"></div>`)
}

async function runsFragment(dataset: KnownDataset): Promise<string> {
  const [runs, scores] = await Promise.all([
    fetchRuns(dataset),
    fetchRecentScores(),
  ])
  const scoresByTrace = indexScoresByTrace(scores)
  // Runs carry no item traces; fetch each run's items to join scores (bounded list).
  const details = await Promise.all(
    runs.map((run) => fetchRunDetail(dataset, run.name).catch(() => null)),
  )
  const aggregates = new Map<string, RunAggregate>()
  for (let i = 0; i < runs.length; i++) {
    const run = runs[i]
    const detail = details[i]
    if (run !== undefined && detail !== null && detail !== undefined) {
      aggregates.set(
        run.id,
        aggregateRun(detail.datasetRunItems, scoresByTrace),
      )
    }
  }
  return runsTable(runs, aggregates)
}

async function detailFragment(
  dataset: KnownDataset,
  runName: string,
): Promise<string> {
  const [detail, pid] = await Promise.all([
    fetchRunDetail(dataset, runName),
    projectId(),
  ])
  const traceIds = detail.datasetRunItems
    .map((item) => item.traceId)
    .filter((traceId): traceId is string => traceId !== null)
  const scoreLists = await Promise.all(traceIds.map(fetchScoresByTrace))
  const scoresByTrace = new Map<string, Score[]>()
  for (let i = 0; i < traceIds.length; i++) {
    const traceId = traceIds[i]
    if (traceId !== undefined) scoresByTrace.set(traceId, scoreLists[i] ?? [])
  }

  const traceLink = (traceId: string | null): string => {
    if (traceId === null || pid === null)
      return '<span class="opacity-40">—</span>'
    return `<a class="link link-primary text-xs" href="${esc(LANGFUSE_URL)}/project/${esc(pid)}/traces/${esc(traceId)}" target="_blank" rel="noreferrer">trace ↗</a>`
  }

  const rows = detail.datasetRunItems
    .map((item) => {
      const itemScores = item.traceId
        ? (scoresByTrace.get(item.traceId) ?? [])
        : []
      const cells = SCORE_COLUMNS.map(({ name }) => {
        const score = itemScores.find((entry) => entry.name === name)
        if (score === undefined || typeof score.value !== 'number') {
          return EMPTY_CELL
        }
        return scoreCell(score.value, String(score.value))
      }).join('')
      return `<tr class="hover"><td class="font-mono">${esc(item.datasetItemId)}</td>${cells}<td>${traceLink(item.traceId)}</td></tr>`
    })
    .join('')

  const head = SCORE_COLUMNS.map(
    (column) => `<th class="text-right">${esc(column.label)}</th>`,
  ).join('')
  const datasetLink =
    pid === null
      ? ''
      : ` · <a class="link link-primary" href="${esc(LANGFUSE_URL)}/project/${esc(pid)}/datasets/${esc(detail.datasetId)}" target="_blank" rel="noreferrer">open dataset in Langfuse ↗</a>`
  return `<div class="card bg-base-200 border border-base-300"><div class="card-body gap-2">
<h3 class="font-mono text-base flex items-center gap-2">${esc(detail.name)} <span class="badge badge-success badge-sm">${detail.datasetRunItems.length} items</span></h3>
<p class="text-xs opacity-60">${esc(detail.description ?? '')}${datasetLink}</p>
<div class="overflow-x-auto"><table class="table table-sm table-zebra">
<thead><tr><th>item</th>${head}<th class="text-right">langfuse</th></tr></thead><tbody>${rows}</tbody></table></div></div></div>`
}

// --- spawn the harness ----------------------------------------------------------------

function positiveIntArg(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const parsed = Number.parseInt(raw, 10)
  return Number.isFinite(parsed) && parsed > 0 ? String(parsed) : null
}

/** The dev server's cwd is not the repo root (mastra serves from a public dir), so find
 *  the root by walking up to where the harness script lives. */
function findRepoRoot(): string {
  let directory = process.cwd()
  for (let depth = 0; depth < 8; depth++) {
    if (existsSync(join(directory, 'src', 'eval', 'experiment.ts')))
      return directory
    const parent = dirname(directory)
    if (parent === directory) break
    directory = parent
  }
  return process.cwd()
}

/** Launch `src/eval/experiment.ts` detached — the run outlives this request (minutes long).
 *  Args are an allowlisted dataset + validated positive integers, passed as an argv array
 *  (never a shell string), so there is no command-injection surface. Child stdout/stderr
 *  go to `.mastra/bench-eval.log` so a failing run is visible, not silently lost. */
function launchEvalRun(options: {
  dataset: KnownDataset
  sample: string | null
  seed: string | null
  runs: string | null
}): void {
  const root = findRepoRoot()
  const logPath = join(root, '.mastra', 'bench-eval.log')
  const args = [
    '--import',
    'tsx',
    '--env-file=.env',
    'src/eval/experiment.ts',
    '--dataset',
    options.dataset,
  ]
  if (options.sample !== null) args.push('--sample', options.sample)
  if (options.seed !== null) args.push('--seed', options.seed)
  if (options.runs !== null) args.push('--runs', options.runs)

  // Run with the server's own Node (absolute path) + tsx loader, from the repo root (not
  // the server's cwd), so `.env` + the script resolve. Log to a file so a failing detached
  // run is inspectable rather than silently lost.
  let output: number | 'ignore' = 'ignore'
  try {
    output = openSync(logPath, 'a')
  } catch {
    output = 'ignore'
  }
  const child = spawn(process.execPath, args, {
    cwd: root,
    detached: true,
    stdio: ['ignore', output, output],
  })
  child.on('error', (error) => {
    // Detached launch failed; record it where run output goes (noConsole rule in effect).
    try {
      appendFileSync(logPath, `[bench] launch failed: ${String(error)}\n`)
    } catch {
      // best-effort — nothing else to do if logging itself fails
    }
  })
  child.unref()
}

/**
 * The `/bench` dashboard route table, mounted on the Mastra server via
 * `server.apiRoutes`: the shell page, the HTMX read fragments (runs list + run
 * detail, backed by the Langfuse REST API), and the POST that spawns an eval run.
 * Dev-only. See `docs/11 Flows/Benchmark Dashboard.md`.
 */
export const benchmarkRoutes = [
  registerApiRoute('/bench', {
    method: 'GET',
    handler: (c) => c.html(page()),
  }),

  registerApiRoute('/bench/runs', {
    method: 'GET',
    handler: async (c) => {
      const dataset = c.req.query('dataset') ?? DEFAULT_DATASET
      if (!isKnownDataset(dataset))
        return c.html('<p class="opacity-60 text-sm">Unknown dataset.</p>')
      try {
        return c.html(await runsFragment(dataset))
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        return c.html(
          `<div role="alert" class="alert alert-error text-sm">Could not load runs: ${esc(message)}</div>`,
        )
      }
    },
  }),

  registerApiRoute('/bench/runs/:runName', {
    method: 'GET',
    handler: async (c) => {
      const runName = c.req.param('runName')
      const dataset = c.req.query('dataset') ?? DEFAULT_DATASET
      if (!isKnownDataset(dataset))
        return c.html('<p class="opacity-60 text-sm">Unknown dataset.</p>')
      try {
        return c.html(await detailFragment(dataset, runName))
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        return c.html(
          `<div role="alert" class="alert alert-error text-sm">Could not load run: ${esc(message)}</div>`,
        )
      }
    },
  }),

  registerApiRoute('/bench/eval', {
    method: 'POST',
    handler: async (c) => {
      const body = await c.req.parseBody()
      const dataset =
        typeof body.dataset === 'string' ? body.dataset : DEFAULT_DATASET
      if (!isKnownDataset(dataset)) {
        return c.html('<p class="opacity-60 text-sm">Unknown dataset.</p>')
      }
      const sample = positiveIntArg(body.sample)
      // The whole-dataset guard in the harness rejects big pools without --sample; nudge here.
      if (sample === null && dataset === 'octopus/simpleqa') {
        return c.html(
          '<div role="alert" class="alert alert-warning text-sm mt-2">SimpleQA is a ~4.3k pool — set a sample size to fire a run.</div>',
        )
      }
      launchEvalRun({
        dataset,
        sample,
        seed: positiveIntArg(body.seed),
        runs: positiveIntArg(body.runs),
      })
      const scope = sample === null ? 'whole set' : `sample of ${sample}`
      return c.html(
        `<div role="alert" class="alert alert-success text-sm mt-2">▶ Launched ${esc(dataset)} (${scope}) — running in the background; the list refreshes every 15s.</div>`,
      )
    },
  }),
]
