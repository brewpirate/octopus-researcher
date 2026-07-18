import { createStep, createWorkflow } from '@mastra/core/workflows'
import { z } from 'zod'
import {
  aggregationSchema,
  coverageSchema,
  type ResearchRecord,
  type ResearchResult,
  recordSchema,
  researchResultSchema,
} from '../schemas/research.schema.ts'
import {
  getRetrievalProvider,
  type RetrievalProvider,
} from '../tools/retrieval.ts'

/**
 * Code-owned research pipeline (docs: 02 Workflows, 07 Research Levels — Tier 2 shape):
 *   plan -> dountil(researchPass) -> aggregateGate -> synthesize
 *
 * The FLOW is code (createWorkflow/createStep), not model discretion — the v1
 * lesson (aggregate_records was agent-optional, called 0x). The loop is hard-capped
 * (safety floor, 10 Evaluation). Retrieval is a swappable PORT; the agent-driven
 * Searcher and the model-authored synthesis prose are wired in a later slice once
 * a model key + the proven retrieval adapter land — the seams are here.
 *
 * @see docs/11 Flows/Research Workflow.md — the as-built control + data-flow
 * diagrams (this file IS the flow that doc depicts).
 */

/**
 * Hard cap on research-pass iterations — the loop's outer safety net (a bounded
 * `dountil`), independent of the `state.done` coverage/no-progress signal.
 */
const MAX_ITERATIONS = 3

const subjectSchema = z.object({
  subject: z
    .string()
    .min(1)
    .describe('The question / idea / topic to research'),
})

type SubjectOutput = z.infer<typeof subjectSchema>

// Structured synthesis output: the model must declare whether the sources
// actually support an answer. Without this schema the honest-negative signal
// (#8) is unreachable — nothing parses a free-text "I can't answer".
const synthesisSchema = z.object({
  answered: z
    .boolean()
    .describe('true ONLY if the provided sources support an answer'),
  text: z
    .string()
    .describe('the answer prose, or what is missing if unanswerable'),
  citedUrls: z
    .array(z.string())
    .default([])
    .describe('URLs actually used from the sources'),
})

// Master workflow state: shared across steps and loop iterations.
const stateSchema = z.object({
  records: z.array(recordSchema).default([]),
  coverage: coverageSchema.default({
    searches: 0,
    fetches: 0,
    distinctSources: 0,
  }),
  done: z.boolean().default(false),
  stopReason: z.string().default(''),
  iterations: z.number().default(0),
  aggregationFailed: z.boolean().optional(),
  aggregation: aggregationSchema.optional(),
})

const planStep = createStep({
  id: 'plan',
  description: 'Mint run identity and initialize run-state.',
  inputSchema: subjectSchema,
  outputSchema: subjectSchema,
  stateSchema,
  execute: async ({ inputData, setState }): Promise<SubjectOutput> => {
    await setState({
      records: [],
      coverage: { searches: 0, fetches: 0, distinctSources: 0 },
      done: false,
      stopReason: '',
      iterations: 0,
    })
    return { subject: inputData.subject }
  },
})

const researchPassStep = createStep({
  id: 'research-pass',
  description:
    'One search+fetch pass; accumulates Records + coverage in state.',
  inputSchema: subjectSchema,
  outputSchema: subjectSchema,
  stateSchema,
  execute: async ({
    inputData,
    state,
    setState,
    requestContext,
  }): Promise<SubjectOutput> => {
    // Provider is INJECTED per-run (requestContext) — no mutable module global
    // shared across runs/tests (principle 9). Falls back to the boot default.
    const provider =
      (requestContext.get('retrievalProvider') as
        | RetrievalProvider
        | undefined) ?? getRetrievalProvider()
    const results = await provider.search(inputData.subject)

    // Skip URLs already fetched in a prior pass: a source that only ever returns
    // the same page is no-progress, not fuel to re-fetch and duplicate records (#8).
    const seenUrls = new Set(state.records.map((rec) => rec.url))
    const fetched: ResearchRecord[] = []
    for (const r of results) {
      if (fetched.length >= 2) break
      if (seenUrls.has(r.url)) continue
      try {
        fetched.push(await provider.fetch(r.url))
      } catch (err) {
        // Fail-loud but resilient (#8 + control-flow try/catch): a single
        // unfetchable source is skipped, never aborts the pass.
        console.warn(
          `fetch failed, skipping ${r.url}: ${err instanceof Error ? err.message : String(err)}`,
        )
      }
    }

    const records = [...state.records, ...fetched]
    const distinctSources = new Set(records.map((r) => r.url)).size
    const coverage = {
      searches: state.coverage.searches + 1,
      fetches: state.coverage.fetches + fetched.length,
      distinctSources,
    }

    // Termination signals (evaluator-in-code): enough distinct sources, or no
    // progress. The hard cap in dountil is the outer safety net.
    const noProgress = fetched.length === 0
    const done = distinctSources >= 2 || noProgress
    let stopReason = ''
    if (noProgress) {
      stopReason = 'no-progress'
    } else if (done) {
      stopReason = 'coverage-met'
    }

    await setState({
      ...state,
      records,
      coverage,
      iterations: state.iterations + 1,
      done,
      stopReason,
    })
    return { subject: inputData.subject }
  },
})

const aggregateGateStep = createStep({
  id: 'aggregate-gate',
  description:
    'Code-gated distinct-count over tabular Records for count-shaped subjects.',
  inputSchema: subjectSchema,
  outputSchema: subjectSchema,
  stateSchema,
  execute: async ({ inputData, state, setState }): Promise<SubjectOutput> => {
    const isCountShaped = /how many|number of|count of/i.test(inputData.subject)
    const tabular = state.records.filter((r) => r.rows.length > 0)

    // Gate: count subject + tabular records present + not yet aggregated. Code
    // decides WHEN it fires; the model never gets to skip it (the marquee v1 fix).
    if (isCountShaped && tabular.length > 0 && !state.aggregation) {
      const rows = tabular.flatMap((r) => r.rows)

      // A key column must be present + non-empty in EVERY row; only such a column
      // can identify an entity. No shared column => we cannot count honestly.
      const perRow = rows.map(
        (row) =>
          new Set(
            Object.keys(row).filter(
              (key) => row[key] != null && row[key] !== '',
            ),
          ),
      )
      const common = [...(perRow[0] ?? [])]
        .filter((col) => perRow.every((cols) => cols.has(col)))
        .sort()

      if (common.length === 0) {
        // Fail LOUD (#7/#8): count-shaped with rows but no shared key. Refuse to
        // emit a count; downstream degrades to partial, never a fabricated zero.
        await setState({
          ...state,
          aggregationFailed: true,
          stopReason: 'aggregate-no-key',
        })
        return { subject: inputData.subject }
      }

      // Label column = the shared column with the most distinct values
      // (deterministic tie-break: first alphabetically). COUNT correctness comes
      // from full-row dedup below, so a suboptimal label never corrupts the count.
      const keyColumn = common.reduce((best, col) =>
        new Set(rows.map((r) => r[col])).size >
        new Set(rows.map((r) => r[best])).size
          ? col
          : best,
      )

      // Distinct ENTITIES = distinct WHOLE rows: two different people who share a
      // name (differing in another column) are NOT collapsed (the v1 roster bug).
      const seen = new Set<string>()
      const distinct = rows.filter((row) => {
        const id = JSON.stringify(Object.entries(row).sort())
        if (seen.has(id)) return false
        seen.add(id)
        return true
      })

      await setState({
        ...state,
        aggregation: {
          keyColumn,
          count: distinct.length,
          values: distinct.map((row) => row[keyColumn]),
          sourceUrls: tabular.map((r) => r.url),
        },
      })
    }
    return { subject: inputData.subject }
  },
})

const synthesizeStep = createStep({
  id: 'synthesize',
  description:
    'Assemble the terminal result from run-state. Honest-negative on empty (#8).',
  inputSchema: subjectSchema,
  outputSchema: researchResultSchema,
  stateSchema,
  execute: async ({ inputData, state, mastra }): Promise<ResearchResult> => {
    const {
      records,
      coverage,
      aggregation,
      aggregationFailed,
      stopReason,
      iterations,
    } = state
    const base = {
      subject: inputData.subject,
      records,
      coverage,
      stopReason,
      iterations,
    }

    if (records.length === 0) {
      return {
        ...base,
        outcome: 'none' as const,
        summary: `No sources found for "${inputData.subject}" (searched ${coverage.searches}x). Honest-negative (#8), not padded.`,
      }
    }

    // Code-computed count wins for count subjects (provenance from Records, not the model).
    if (aggregation) {
      return {
        ...base,
        aggregation,
        outcome: 'answered' as const,
        summary: `Computed ${aggregation.count} distinct ${aggregation.keyColumn} across ${aggregation.sourceUrls.length} source(s).`,
      }
    }

    // Count-shaped but the gate could not establish a key: fail loud as a partial
    // (never a fabricated count) — the v1 marquee failure, refused not rebuilt.
    if (aggregationFailed) {
      return {
        ...base,
        outcome: 'partial' as const,
        summary: `Count-shaped subject, but sources share no common key column to count on. Refusing to emit a count (#7/#8). Gathered ${records.length} record(s) across ${coverage.distinctSources} source(s).`,
      }
    }

    // Model-authored synthesis from fetched content. Skipped with no Mastra
    // context (e.g. unit tests) — a structured partial, never a fabrication.
    if (!mastra) {
      return {
        ...base,
        outcome: 'partial' as const,
        summary: `Gathered ${records.length} record(s) across ${coverage.distinctSources} source(s); synthesis skipped (no model context).`,
      }
    }

    const sources = records
      .map(
        (r, i) =>
          `[${i + 1}] ${r.title}\nURL: ${r.url}\n${r.content.slice(0, 6000)}`,
      )
      .join('\n\n')
    const response = await mastra
      .getAgent('synthesizer')
      .generate(
        `Subject: ${inputData.subject}\n\nSources:\n${sources}\n\nAnswer the subject using ONLY these sources; cite the URLs you used. If unanswerable, say so.`,
        { structuredOutput: { schema: synthesisSchema } },
      )
    const answer = response.object

    // Honest-negative reaches the terminal result: an unsupported answer is
    // outcome 'none' (not a padded 'answered'), which the harness maps to the
    // declinedToAnswer signal (#8). No output schema => no reachable decline.
    if (!answer || answer.answered === false) {
      return {
        ...base,
        outcome: 'none' as const,
        summary:
          answer?.text ??
          `Sources do not support an answer for "${inputData.subject}".`,
      }
    }

    return {
      ...base,
      outcome: 'answered' as const,
      summary: answer.text,
    }
  },
})

/**
 * The code-owned research workflow: `plan → dountil(researchPass) → aggregateGate
 * → synthesize`. The flow shape is code, not model discretion (the v1 lesson). See
 * `docs/11 Flows/Research Workflow.md` for the full control + data-flow diagrams.
 */
export const researchWorkflow = createWorkflow({
  id: 'research',
  inputSchema: subjectSchema,
  outputSchema: researchResultSchema,
  stateSchema,
})
  .then(planStep)
  .dountil(
    researchPassStep,
    async ({ state, iterationCount }) =>
      iterationCount >= MAX_ITERATIONS || state.done,
  )
  .then(aggregateGateStep)
  .then(synthesizeStep)
  .commit()

export { MAX_ITERATIONS }
