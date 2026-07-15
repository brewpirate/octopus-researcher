import { createStep, createWorkflow } from '@mastra/core/workflows'
import { z } from 'zod'
import {
  aggregationSchema,
  coverageSchema,
  type ResearchRecord,
  type ResearchResult,
  recordSchema,
  researchResultSchema,
} from '../domain/types.ts'
import { getRetrievalProvider } from '../tools/retrieval.ts'

/**
 * Code-owned research pipeline (docs: 02 Workflows, 07 Research Levels — Tier 2 shape):
 *   plan -> dountil(researchPass) -> aggregateGate -> synthesize
 *
 * The FLOW is code (createWorkflow/createStep), not model discretion — the v1
 * lesson (aggregate_records was agent-optional, called 0x). The loop is hard-capped
 * (safety floor, 10 Evaluation). Retrieval is a swappable PORT; the agent-driven
 * Searcher and the model-authored synthesis prose are wired in a later slice once
 * a model key + the proven retrieval adapter land — the seams are here.
 */

const MAX_ITERATIONS = 3

const subjectSchema = z.object({
  subject: z
    .string()
    .min(1)
    .describe('The question / idea / topic to research'),
})

type SubjectOutput = z.infer<typeof subjectSchema>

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
  execute: async ({ inputData, state, setState }): Promise<SubjectOutput> => {
    const provider = getRetrievalProvider()
    const results = await provider.search(inputData.subject)

    const fetched: ResearchRecord[] = []
    for (const r of results) {
      if (fetched.length >= 2) break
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
      const keyColumn = 'name'
      const values = [
        ...new Set(
          tabular
            .flatMap((r) => r.rows.map((row) => row[keyColumn]))
            .filter((v): v is string => Boolean(v)),
        ),
      ]
      await setState({
        ...state,
        aggregation: {
          keyColumn,
          count: values.length,
          values,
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
    const { records, coverage, aggregation, stopReason, iterations } = state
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
      )

    return {
      ...base,
      outcome: 'answered' as const,
      summary: response.text,
    }
  },
})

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
