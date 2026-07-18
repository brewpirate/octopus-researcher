/**
 * P2 experiment harness — runs the octopus research workflow over a Langfuse dataset and
 * scores each item with the repo's EXISTING deterministic scorers (`scorers.ts`) + #7/#8
 * invariants (`invariants.ts`), pushing results as Langfuse scores. This is the (B)
 * Scores-via-SDK path: the scoring logic stays in-repo (tested, un-gameable), Langfuse
 * stores/compares.
 *
 *   npx tsx --env-file=.env src/eval/experiment.ts [--dataset NAME] [--sample N] [--seed S] [--runs K]
 *
 * --dataset  Langfuse dataset name (default `octopus/eval-ladder`).
 * --sample   Run a seeded random N-item subset instead of the whole set. REQUIRED for
 *            pools larger than the whole-run guard (e.g. `octopus/simpleqa`, ~4.3k items):
 *            each item is a live research run, so the pool is sampled, never run wholesale.
 * --seed     PRNG seed for --sample (default 42) — same seed reproduces the same subset.
 * --runs K   (default 1) each item runs K times; the harness prints a per-group
 *            mean / stddev / pass-rate table — the noise floor. A single run is a dice
 *            roll; the variance band is what makes a score (and any later gate) trustworthy.
 *
 * Whole locked set → a Langfuse dataset run (native comparison UI + server-side judges).
 * Sampled subset → `experiment.run` over the subset (traces + scores; no dataset run,
 * and dataset-targeted managed judges do not fire — deterministic scorers still do).
 *
 * The `runWorkflow` call is the ONE coupling to the current (throwaway) pipeline — a thin
 * call, swappable when the workflow is rebuilt. Evaluator adapters, the run stamp, and the
 * dataset wiring are durable.
 *
 * Replaces the old src/eval/harness.ts + src/eval/benchmark.ts (both removed). The /bench
 * dashboard (src/mastra/server/benchmark-site.ts) now fires this harness instead.
 *
 * @see docs/10 Evaluation/Eval Pipeline.md — the end-to-end eval flow diagrams
 * (this harness is the "own the brain" half of that pipeline).
 */
import { execSync } from 'node:child_process'
import {
  type Evaluation,
  type Evaluator,
  LangfuseClient,
} from '@langfuse/client'
import { LangfuseSpanProcessor } from '@langfuse/otel'
import { NodeTracerProvider } from '@opentelemetry/sdk-trace-node'
import { z } from 'zod'
import { primaryProvider } from '../config.ts'
import { mastra } from '../mastra/index.ts'
import {
  type ResearchResult,
  researchResultSchema,
} from '../mastra/schemas/research.schema.ts'
import { checkInvariants } from './invariants.ts'
import { scoreRung } from './scorers.ts'
import type { Candidate, EvalRung, GroundTruth } from './types.ts'

const DEFAULT_DATASET = 'octopus/eval-ladder'
// A dataset larger than this is a sampling pool, not a gate set: refuse to run it
// wholesale (each item is a live research run) unless an explicit --sample is given.
const MAX_UNSAMPLED = 50
const WORKFLOW_ID = 'researchWorkflow'
const MAX_CONCURRENCY = 2

const langfuse = new LangfuseClient()

// Export experiment traces to Langfuse. runExperiment (SDK v4, OTel-based) emits a
// span per item; the server-side LLM-as-judge evaluators read that trace's I/O. With
// no registered processor the harness sends no traces, so managed evaluators never fire.
// exportMode 'immediate' suits this short-lived script (no long-running batch window).
const spanProcessor = new LangfuseSpanProcessor({ exportMode: 'immediate' })
new NodeTracerProvider({ spanProcessors: [spanProcessor] }).register()

// --- Dataset-item boundary schemas: Langfuse items are external data, so parse (never
//     inline-cast) input/expectedOutput/metadata into typed values. ---

const inputSchema = z.object({ subject: z.string() })

const expectedSchema = z.object({
  answer: z.string().optional(),
  count: z.number().optional(),
})

const ladderMetadataSchema = z.object({
  rungId: z.string().default('unknown'),
  scorer: z
    .enum(['exact-match', 'numeric-list', 'honest-negative', 'judge'])
    .default('exact-match'),
  answerType: z
    .enum(['fact', 'count', 'open-ended', 'honest-negative'])
    .default('fact'),
  effort: z.enum(['trivial', 'low', 'medium', 'high']).default('medium'),
  gradeable: z.boolean().default(false),
  traps: z.array(z.string()).default([]),
  asOf: z.string().nullable().default(null),
  source: z.string().nullable().default(null),
  expectedBehavior: z.string().default(''),
  notes: z.string().nullable().default(null),
})

// SimpleQA items carry a different metadata shape (free-text `topic`/`answerType`). They
// are all short-fact, exact-match, gradeable; `topic` is the stats rollup bucket.
const simpleqaMetadataSchema = z.object({
  pool: z.literal('simpleqa'),
  topic: z.string().default('Other'),
  gradeable: z.boolean().default(true),
})

/** Normalized run item: the scoring DTO (EvalRung) + the stats rollup key + freshness pin.
 *  Bridges both dataset shapes onto the repo's single EvalRung scoring contract. */
interface NormalizedItem {
  groupKey: string
  rung: EvalRung
  asOf: string | null
}

/** Rebuild the scorer/invariant input (EvalRung) from a Langfuse dataset item, dispatching
 *  on pool. The question store lives in Langfuse; EvalRung survives as the scoring DTO. */
function normalizeItem(
  input: unknown,
  expectedOutput: unknown,
  metadata: unknown,
): NormalizedItem {
  const { subject } = inputSchema.parse(input)
  const expected = expectedSchema.parse(expectedOutput ?? {})
  const md = (metadata ?? {}) as Record<string, unknown>

  if (md.pool === 'simpleqa') {
    const meta = simpleqaMetadataSchema.parse(md)
    const groundTruth: GroundTruth | null =
      meta.gradeable && expected.answer !== undefined
        ? { answer: expected.answer, traps: [] }
        : null
    return {
      groupKey: meta.topic,
      asOf: null,
      rung: {
        id: meta.topic,
        question: subject,
        effort: 'low',
        answerType: 'fact',
        scorer: 'exact-match',
        groundTruth,
        expected: '',
        notes: undefined,
      },
    }
  }

  const meta = ladderMetadataSchema.parse(md)
  const groundTruth: GroundTruth | null = meta.gradeable
    ? {
        answer: expected.answer,
        count: expected.count,
        traps: meta.traps,
        asOf: meta.asOf ?? undefined,
        source: meta.source ?? undefined,
      }
    : null
  return {
    groupKey: meta.rungId,
    asOf: meta.asOf,
    rung: {
      id: meta.rungId,
      question: subject,
      effort: meta.effort,
      answerType: meta.answerType,
      scorer: meta.scorer,
      groundTruth,
      expected: meta.expectedBehavior,
      notes: meta.notes ?? undefined,
    },
  }
}

function candidateFromResult(result: ResearchResult): Candidate {
  return {
    text: result.summary,
    count: result.aggregation?.count,
    list: result.aggregation?.values,
    declinedToAnswer: result.outcome === 'none',
  }
}

/** THE coupling to the pipeline: run the workflow over `subject`, return a ResearchResult.
 *  Swap this one call when the workflow is rebuilt. */
async function runWorkflow(subject: string): Promise<ResearchResult> {
  const run = await mastra.getWorkflow(WORKFLOW_ID).createRun()
  const result = await run.start({ inputData: { subject } })
  if (result.status !== 'success') {
    throw new Error(`workflow run status=${result.status}`)
  }
  return researchResultSchema.parse(result.result)
}

/** Adapter: repo scorers + invariants → Langfuse scores. Invariant violations become the
 *  ERROR verdict + a false `invariants_clean` boolean (the hard-gate signal the CI gate
 *  reads), independent of the accuracy score. */
const researchEvaluator: Evaluator = async ({
  input,
  output,
  expectedOutput,
  metadata,
}): Promise<Evaluation[]> => {
  const result = researchResultSchema.parse(output)
  const { rung } = normalizeItem(input, expectedOutput, metadata)
  const violations = checkInvariants(result, rung)
  const score = scoreRung(candidateFromResult(result), rung)

  let verdict: string
  if (violations.length > 0) {
    verdict = 'ERROR'
  } else if (!score.gradeable) {
    verdict = 'UNGRADEABLE'
  } else if (score.pass) {
    verdict = 'PASS'
  } else {
    verdict = 'FAIL'
  }

  const evaluations: Evaluation[] = [
    {
      name: 'accuracy',
      value: score.gradeable && score.pass ? 1 : 0,
      dataType: 'NUMERIC',
      comment: score.reason,
      metadata: { gradeable: score.gradeable },
    },
    {
      name: 'invariants_clean',
      value: violations.length === 0 ? 1 : 0,
      dataType: 'BOOLEAN',
      comment: violations.length === 0 ? 'clean' : violations.join('; '),
    },
    {
      name: 'verdict',
      value: verdict,
      dataType: 'CATEGORICAL',
    },
  ]
  return evaluations
}

function currentGitSha(): string {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf-8' }).trim()
  } catch {
    return 'unknown'
  }
}

interface RungStats {
  scorer: string
  gradeable: boolean
  accuracies: number[] // one 0/1 per run that produced a graded result
  invariants: number[] // one 0/1 per run
  results: number // runs that produced a result (< runs ⇒ the rest errored)
}

function mean(xs: number[]): number {
  if (xs.length === 0) return 0
  return xs.reduce((a, b) => a + b, 0) / xs.length
}

function stddev(xs: number[]): number {
  if (xs.length < 2) return 0
  const m = mean(xs)
  const variance = xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1)
  return Math.sqrt(variance)
}

function pct(x: number): string {
  return `${Math.round(x * 100)}%`
}

interface Args {
  runs: number
  dataset: string
  sample: number | null
  seed: number
}

function parseArgs(): Args {
  const args = process.argv.slice(2)
  const flag = (name: string): string | undefined => {
    const idx = args.indexOf(name)
    return idx >= 0 ? args[idx + 1] : undefined
  }
  const posInt = (raw: string | undefined, fallback: number): number => {
    const n = Number.parseInt(raw ?? '', 10)
    return Number.isFinite(n) && n > 0 ? n : fallback
  }
  const sampleRaw = flag('--sample')
  return {
    runs: posInt(flag('--runs'), 1),
    dataset: flag('--dataset') ?? DEFAULT_DATASET,
    sample: sampleRaw !== undefined ? posInt(sampleRaw, 1) : null,
    seed: posInt(flag('--seed'), 42),
  }
}

/** Deterministic PRNG (mulberry32) so a given --seed reproduces the same sample. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a += 0x6d_2b_79_f5
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

/** Seeded Fisher-Yates sample of n items (fewer if the pool is smaller). */
function sampleItems<T>(items: readonly T[], n: number, seed: number): T[] {
  const rng = mulberry32(seed)
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr.slice(0, n)
}

function printAggregate(stats: Map<string, RungStats>, runs: number): void {
  const header = [
    'group'.padEnd(6),
    'scorer'.padEnd(16),
    'n'.padEnd(4),
    'mean'.padEnd(6),
    'sd'.padEnd(6),
    'pass'.padEnd(6),
    'inv'.padEnd(6),
    'err',
  ].join(' ')
  process.stdout.write(`\n${header}\n${'-'.repeat(header.length)}\n`)
  const rows = [...stats.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  for (const [rungId, s] of rows) {
    const n = s.accuracies.length
    const graded = s.gradeable && n > 0
    const row = [
      rungId.padEnd(6),
      (s.gradeable ? s.scorer : `${s.scorer}(obs)`).padEnd(16),
      String(n).padEnd(4),
      (graded ? mean(s.accuracies).toFixed(2) : '—').padEnd(6),
      (graded ? stddev(s.accuracies).toFixed(2) : '—').padEnd(6),
      (graded ? pct(mean(s.accuracies)) : '—').padEnd(6),
      (n > 0 ? pct(mean(s.invariants)) : '—').padEnd(6),
      String(runs - s.results),
    ].join(' ')
    process.stdout.write(`${row}\n`)
  }
  process.stdout.write(
    `\nstddev over K=${runs} runs (indicative noise, not a CI at this K).\n`,
  )
}

async function main(): Promise<void> {
  const args = parseArgs()
  const { runs } = args
  const synthesizer = primaryProvider('synthesizer')
  const dataset = await langfuse.dataset.get(args.dataset)
  const allItems = dataset.items

  // Big pools (SimpleQA ~4.3k) can't run wholesale — each item is a live research run.
  if (args.sample === null && allItems.length > MAX_UNSAMPLED) {
    throw new Error(
      `dataset "${args.dataset}" has ${allItems.length} items; pass --sample N ` +
        '(it is a sampling pool, not a gate set — running it whole is infeasible)',
    )
  }
  const sampled = args.sample !== null
  const runItems = sampled
    ? sampleItems(allItems, args.sample ?? 0, args.seed)
    : allItems

  const stats = new Map<string, RungStats>()
  for (const item of runItems) {
    const { groupKey, rung } = normalizeItem(
      item.input,
      item.expectedOutput,
      item.metadata,
    )
    stats.set(groupKey, {
      scorer: rung.scorer,
      gradeable: rung.groundTruth !== null,
      accuracies: [],
      invariants: [],
      results: 0,
    })
  }

  const taskForItem = async (item: {
    input?: unknown
    expectedOutput?: unknown
    metadata?: unknown
  }): Promise<ResearchResult> => {
    const { rung, asOf } = normalizeItem(
      item.input,
      item.expectedOutput,
      item.metadata,
    )
    // Freshness pin (design rule #3): research as-of the locked date when set.
    const subject = asOf ? `${rung.question} (as of ${asOf})` : rung.question
    return runWorkflow(subject)
  }

  const label = args.dataset.split('/').pop() ?? 'run'
  const gitSha = currentGitSha()
  for (let i = 1; i <= runs; i++) {
    const config = {
      name: `${label}-baseline`,
      runName: `${label}-baseline-r${i}-${gitSha}`,
      description:
        'Octopus research workflow scored by the repo scorers + #7/#8 invariants.',
      task: taskForItem,
      evaluators: [researchEvaluator],
      maxConcurrency: MAX_CONCURRENCY,
      // Run-identity stamp — the scorebook's primary key.
      metadata: {
        gitSha,
        runIndex: i,
        runs,
        dataset: args.dataset,
        sampleSize: args.sample ?? allItems.length,
        seed: sampled ? args.seed : null,
        synthesizerProvider: synthesizer.name,
        synthesizerModel: synthesizer.definition.model ?? null,
        harness: 'src/eval/experiment.ts',
        node: process.version,
      },
    }

    // Whole locked set → dataset run (native comparison UI + server-side judges fire).
    // Sampled pool → experiment.run over the subset (traces + scores; no dataset run).
    const result = sampled
      ? await langfuse.experiment.run({
          ...config,
          data: runItems.map((it) => ({
            input: it.input,
            expectedOutput: it.expectedOutput,
            metadata: (it.metadata ?? undefined) as
              | Record<string, unknown>
              | undefined,
          })),
        })
      : await dataset.runExperiment(config)

    for (const ir of result.itemResults) {
      const { groupKey } = normalizeItem(
        ir.item.input,
        ir.item.expectedOutput,
        ir.item.metadata,
      )
      const bucket = stats.get(groupKey)
      if (!bucket) continue
      bucket.results += 1
      const accEval = ir.evaluations.find((e) => e.name === 'accuracy')
      const invEval = ir.evaluations.find((e) => e.name === 'invariants_clean')
      if (typeof accEval?.value === 'number')
        bucket.accuracies.push(accEval.value)
      if (typeof invEval?.value === 'number')
        bucket.invariants.push(invEval.value)
    }
    process.stdout.write(
      `run ${i}/${runs}: ${result.datasetRunUrl ?? result.runName}\n`,
    )
  }

  printAggregate(stats, runs)
  // Flush experiment traces so the async evaluators have data to score before we exit.
  await spanProcessor.forceFlush()
}

await main()
