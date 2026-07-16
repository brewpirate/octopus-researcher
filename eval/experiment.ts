/**
 * P2 experiment harness — runs the octopus research workflow over the Langfuse
 * `octopus/eval-ladder` dataset and scores each item with the repo's EXISTING deterministic
 * scorers (`scorers.ts`) + #7/#8 invariants (`invariants.ts`), pushing results as Langfuse
 * scores on a dataset run. This is the (B) Scores-via-SDK path: the scoring logic stays
 * in-repo (tested, un-gameable), Langfuse stores/compares.
 *
 *   npx tsx --env-file=.env eval/experiment.ts [--runs K]
 *
 * With --runs K (default 1) each rung runs K times and the harness prints a per-rung
 * mean / stddev / pass-rate table — the noise floor. A single run is a dice roll; the
 * variance band is what makes a score (and any later gate) trustworthy.
 *
 * The `runWorkflow` call is the ONE coupling to the current (throwaway) pipeline — a thin
 * call, swappable when the workflow is rebuilt. Evaluator adapters, the run stamp, and the
 * dataset wiring are durable.
 *
 * Replaces the old eval/harness.ts + eval/benchmark.ts + the /bench dashboard.
 */
import { execSync } from 'node:child_process'
import {
  type Evaluation,
  type Evaluator,
  LangfuseClient,
} from '@langfuse/client'
import { z } from 'zod'
import { primaryProvider } from '../src/config.ts'
import {
  type ResearchResult,
  researchResultSchema,
} from '../src/mastra/domain/types.ts'
import { mastra } from '../src/mastra/index.ts'
import { checkInvariants } from './invariants.ts'
import { scoreRung } from './scorers.ts'
import type { Candidate, EvalRung, GroundTruth } from './types.ts'

const DATASET_NAME = 'octopus/eval-ladder'
const WORKFLOW_ID = 'researchWorkflow'
const MAX_CONCURRENCY = 2

const langfuse = new LangfuseClient()

// --- Dataset-item boundary schemas: Langfuse items are external data, so parse (never
//     inline-cast) input/expectedOutput/metadata into typed values. ---

const ladderInputSchema = z.object({ subject: z.string() })

const ladderExpectedSchema = z.object({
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

/** Rebuild the scorer/invariant input (EvalRung) from a Langfuse dataset item. The question
 *  store now lives in Langfuse; EvalRung survives only as the in-process scoring DTO. */
function rungFromItem(
  input: unknown,
  expectedOutput: unknown,
  metadata: unknown,
): EvalRung {
  const meta = ladderMetadataSchema.parse(metadata ?? {})
  const expected = ladderExpectedSchema.parse(expectedOutput ?? {})
  const { subject } = ladderInputSchema.parse(input)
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
    id: meta.rungId,
    question: subject,
    effort: meta.effort,
    answerType: meta.answerType,
    scorer: meta.scorer,
    groundTruth,
    expected: meta.expectedBehavior,
    notes: meta.notes ?? undefined,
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
const ladderEvaluator: Evaluator = async ({
  input,
  output,
  expectedOutput,
  metadata,
}): Promise<Evaluation[]> => {
  const result = researchResultSchema.parse(output)
  const rung = rungFromItem(input, expectedOutput, metadata)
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

function parseRuns(): number {
  const args = process.argv.slice(2)
  const idx = args.indexOf('--runs')
  if (idx >= 0) {
    const k = Number.parseInt(args[idx + 1] ?? '', 10)
    if (Number.isFinite(k) && k > 0) return k
  }
  return 1
}

function printAggregate(stats: Map<string, RungStats>, runs: number): void {
  const header = [
    'rung'.padEnd(6),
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
  const runs = parseRuns()
  const synthesizer = primaryProvider('synthesizer')
  const dataset = await langfuse.dataset.get(DATASET_NAME)

  const stats = new Map<string, RungStats>()
  for (const item of dataset.items) {
    const meta = ladderMetadataSchema.parse(item.metadata ?? {})
    stats.set(meta.rungId, {
      scorer: meta.scorer,
      gradeable: meta.gradeable,
      accuracies: [],
      invariants: [],
      results: 0,
    })
  }

  const gitSha = currentGitSha()
  for (let i = 1; i <= runs; i++) {
    const result = await dataset.runExperiment({
      name: 'ladder-baseline',
      runName: `ladder-baseline-r${i}-${gitSha}`,
      description:
        'Octopus research workflow over the E-ladder, scored by the repo scorers + #7/#8 invariants.',
      // The one swappable coupling to the pipeline.
      task: async (item): Promise<ResearchResult> => {
        const { subject } = ladderInputSchema.parse(item.input)
        const meta = ladderMetadataSchema.parse(item.metadata ?? {})
        // Freshness pin (design rule #3): research as-of the locked date.
        const pinnedSubject = meta.asOf
          ? `${subject} (as of ${meta.asOf})`
          : subject
        return runWorkflow(pinnedSubject)
      },
      evaluators: [ladderEvaluator],
      maxConcurrency: MAX_CONCURRENCY,
      // Run-identity stamp — the scorebook's primary key (extend with configHash/seed later).
      metadata: {
        gitSha,
        runIndex: i,
        runs,
        synthesizerProvider: synthesizer.name,
        synthesizerModel: synthesizer.definition.model ?? null,
        harness: 'eval/experiment.ts',
        node: process.version,
      },
    })

    for (const ir of result.itemResults) {
      const meta = ladderMetadataSchema.parse(ir.item.metadata ?? {})
      const bucket = stats.get(meta.rungId)
      if (!bucket) continue
      bucket.results += 1
      const accEval = ir.evaluations.find((e) => e.name === 'accuracy')
      const invEval = ir.evaluations.find((e) => e.name === 'invariants_clean')
      if (typeof accEval?.value === 'number')
        bucket.accuracies.push(accEval.value)
      if (typeof invEval?.value === 'number') {
        bucket.invariants.push(invEval.value)
      }
    }
    process.stdout.write(
      `run ${i}/${runs}: ${result.datasetRunUrl ?? result.runName}\n`,
    )
  }

  printAggregate(stats, runs)
}

await main()
