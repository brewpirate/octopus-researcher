import { registerApiRoute } from '@mastra/core/server'
import { runEvalRung } from '../../../eval/harness.ts'
import { LADDER, LOCKED_RUNGS } from '../../../eval/ladder.ts'
import type { EvalRunResult } from '../../../eval/types.ts'
import { researchResultSchema } from '../domain/types.ts'

/**
 * Dev benchmark site (docs D8 / D11): a server-rendered HTMX + Alpine dashboard
 * on Mastra's Hono — trigger a research run, list runs, view a run's result, and
 * deep-link to Langfuse. No build step (CDN script tags). Reads Mastra's workflow
 * run store for now; the persisted domain run-state store (D9) is a later build,
 * which is also what a precise per-run Langfuse trace deep-link needs.
 */

const WORKFLOW_ID = 'researchWorkflow'
const LANGFUSE_URL: string =
  process.env.LANGFUSE_BASE_URL ?? 'http://localhost:3000'

function esc(s: string): string {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function statusOf(snapshot: unknown): string {
  if (snapshot && typeof snapshot === 'object' && 'status' in snapshot) {
    return String(snapshot.status)
  }
  return 'unknown'
}

function runRow(runId: string, createdAt: Date, status: string): string {
  const when =
    createdAt instanceof Date
      ? createdAt.toISOString().replace('T', ' ').slice(0, 19)
      : ''
  return `<div class="run"><a hx-get="/bench/runs/${esc(runId)}" hx-target="#detail" hx-swap="innerHTML" href="#">${esc(runId.slice(0, 8))}</a> <span class="muted">${esc(when)} · ${esc(status)}</span></div>`
}

function layout(body: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Octopus — Dev Benchmark</title>
<script src="https://unpkg.com/htmx.org@2.0.4"></script>
<script defer src="https://unpkg.com/alpinejs@3.14.8/dist/cdn.min.js"></script>
<style>
body{font:14px/1.55 system-ui,sans-serif;max-width:920px;margin:2rem auto;padding:0 1rem;color:#222}
h1{font-size:1.3rem}h2{font-size:1rem;margin-top:1.5rem}
input,button{font:inherit;padding:.45rem .6rem;border:1px solid #ccc;border-radius:6px}
button{background:#111;color:#fff;cursor:pointer}
.run{border:1px solid #e3e3e3;border-radius:6px;padding:.45rem .7rem;margin:.4rem 0}
.muted{color:#888}a{color:#06c;text-decoration:none}
pre{background:#f6f6f6;padding:.75rem;border-radius:6px;overflow:auto;white-space:pre-wrap}
.pill{display:inline-block;padding:.05rem .5rem;border-radius:999px;background:#eef;font-size:.8rem}
table{border-collapse:collapse;width:100%;margin:.5rem 0}
th,td{text-align:left;padding:.35rem .5rem;border-bottom:1px solid #eee;font-size:.9rem}
.v-PASS{color:#137a2b;font-weight:600}.v-FAIL{color:#b00020;font-weight:600}
.v-UNGRADEABLE,.v-ERROR{color:#a05a00;font-weight:600}
button[disabled]{opacity:.5;cursor:progress}
</style></head><body>${body}</body></html>`
}

function detailHtml(runId: string, exec: unknown): string {
  const langfuse = `<p><a href="${esc(LANGFUSE_URL)}" target="_blank" rel="noreferrer">Open Langfuse ↗</a> <span class="muted">(per-run trace deep-link pending D9 runId→traceId capture)</span></p>`
  if (exec && typeof exec === 'object' && 'status' in exec) {
    if (exec.status === 'success' && 'result' in exec) {
      const parsed = researchResultSchema.safeParse(exec.result)
      if (parsed.success) {
        const r = parsed.data
        const records = r.records
          .map(
            (x) =>
              `<li><a href="${esc(x.url)}" target="_blank" rel="noreferrer">${esc(x.title)}</a></li>`,
          )
          .join('')
        return `<h3>Run ${esc(runId.slice(0, 8))} <span class="pill">${esc(r.outcome)}</span></h3>
<p><strong>Subject:</strong> ${esc(r.subject)}</p>
<p><strong>Answer:</strong></p><pre>${esc(r.summary)}</pre>
<p class="muted">iterations: ${r.iterations} · searches: ${r.coverage.searches} · fetches: ${r.coverage.fetches} · distinct sources: ${r.coverage.distinctSources} · stop: ${esc(r.stopReason)}</p>
${r.aggregation ? `<p><strong>Aggregation:</strong> ${r.aggregation.count} distinct ${esc(r.aggregation.keyColumn)}</p>` : ''}
<p><strong>Sources (${r.records.length}):</strong></p><ul>${records}</ul>${langfuse}`
      }
    }
    return `<h3>Run ${esc(runId.slice(0, 8))} <span class="pill">${esc(statusOf(exec))}</span></h3><p class="muted">No parseable result yet (running, failed, or pre-domain-schema).</p>${langfuse}`
  }
  return `<p class="muted">Run ${esc(runId)} not found.</p>`
}
function evalResultsHtml(results: EvalRunResult[]): string {
  const rows = results
    .map(
      (result) =>
        `<tr><td>${esc(result.id)}</td><td class="muted">${esc(result.scorer)}</td><td class="v-${esc(result.verdict)}">${esc(result.verdict)}</td><td>${esc(result.reason)}</td><td class="muted">${result.iterations}it · ${result.ms}ms</td></tr>`,
    )
    .join('')
  return `<table><thead><tr><th>Rung</th><th>Scorer</th><th>Verdict</th><th>Reason</th><th>Run</th></tr></thead><tbody>${rows}</tbody></table>`
}

export const benchmarkRoutes = [
  registerApiRoute('/bench', {
    method: 'GET',
    handler: async (c) =>
      c.html(
        layout(`<h1>🐙 Octopus — Dev Benchmark</h1>
<form hx-post="/bench/runs" hx-target="#runs" hx-swap="innerHTML" x-data @htmx:after-request="$el.reset()">
  <input name="subject" placeholder="Research subject…" size="56" required>
  <button type="submit">Run</button>
</form>
<h2>Evals</h2>
<button hx-post="/bench/evals" hx-target="#eval-results" hx-swap="innerHTML" hx-disabled-elt="this">Run baseline evals (E0 / E3 / E7)</button>
<div id="eval-results"></div>
<h2>Runs</h2>
<div id="runs" hx-get="/bench/runs" hx-trigger="load, every 5s"></div>
<div id="detail"></div>`),
      ),
  }),

  registerApiRoute('/bench/runs', {
    method: 'GET',
    handler: async (c) => {
      const workflow = c.get('mastra').getWorkflow(WORKFLOW_ID)
      const { runs } = await workflow.listWorkflowRuns()
      const rows = runs
        .map((r) => runRow(r.runId, r.createdAt, statusOf(r.snapshot)))
        .join('')
      return c.html(rows || `<p class="muted">No runs yet.</p>`)
    },
  }),

  registerApiRoute('/bench/runs', {
    method: 'POST',
    handler: async (c) => {
      const body = await c.req.parseBody()
      const subject =
        typeof body.subject === 'string' ? body.subject.trim() : ''
      const workflow = c.get('mastra').getWorkflow(WORKFLOW_ID)
      if (subject) {
        const run = await workflow.createRun()
        await run.startAsync({ inputData: { subject } })
      }
      const { runs } = await workflow.listWorkflowRuns()
      const rows = runs
        .map((r) => runRow(r.runId, r.createdAt, statusOf(r.snapshot)))
        .join('')
      return c.html(rows || `<p class="muted">No runs yet.</p>`)
    },
  }),

  registerApiRoute('/bench/runs/:id', {
    method: 'GET',
    handler: async (c) => {
      const id = c.req.param('id')
      const workflow = c.get('mastra').getWorkflow(WORKFLOW_ID)
      const exec = await workflow.getWorkflowRunById(id)
      return c.html(detailHtml(id, exec))
    },
  }),
  registerApiRoute('/bench/evals', {
    method: 'POST',
    handler: async (c) => {
      const mastra = c.get('mastra')
      const rungs = LADDER.filter((rung) => LOCKED_RUNGS.includes(rung.id))
      const results = await Promise.all(
        rungs.map((rung) => runEvalRung(mastra, rung)),
      )
      return c.html(evalResultsHtml(results))
    },
  }),
]
