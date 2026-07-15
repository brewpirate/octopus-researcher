import type { Mastra } from '@mastra/core'
import { researchResultSchema } from '../src/mastra/domain/types.ts'
import { scoreRung } from './scorers.ts'
import type { Candidate, EvalRung, EvalRunResult } from './types.ts'

const WORKFLOW_ID = 'researchWorkflow'

/**
 * Runs one eval rung through the live research workflow and grades it with the
 * deterministic scorers. Shared by the CLI benchmark (`eval/benchmark.ts`) and
 * the dashboard "Run evals" button (`src/mastra/server/benchmark-site.ts`) so
 * both paths grade identically — a bug fixed in one is fixed in both.
 */
export async function runEvalRung(
  mastra: Mastra,
  rung: EvalRung,
): Promise<EvalRunResult> {
  const started = Date.now()
  const run = await mastra.getWorkflow(WORKFLOW_ID).createRun()
  const result = await run.start({ inputData: { subject: rung.question } })
  const ms = Date.now() - started

  const base = {
    id: rung.id,
    scorer: rung.scorer,
    expected: rung.expected,
    outcome: '-',
    iterations: 0,
    searches: 0,
    fetches: 0,
    distinctSources: 0,
    summary: '',
    ms,
  }

  if (result.status !== 'success') {
    return {
      ...base,
      verdict: 'ERROR',
      reason: `workflow run ${result.status}`,
    }
  }

  const parsed = researchResultSchema.safeParse(result.result)
  if (!parsed.success) {
    return {
      ...base,
      verdict: 'ERROR',
      reason: 'result did not match the research schema',
    }
  }

  const data = parsed.data
  const candidate: Candidate = {
    text: data.summary,
    count: data.aggregation?.count,
    list: data.aggregation?.values,
  }
  const score = scoreRung(candidate, rung)

  let verdict: EvalRunResult['verdict']
  if (!score.gradeable) {
    verdict = 'UNGRADEABLE'
  } else if (score.pass) {
    verdict = 'PASS'
  } else {
    verdict = 'FAIL'
  }

  return {
    ...base,
    verdict,
    reason: score.reason,
    outcome: data.outcome,
    iterations: data.iterations,
    searches: data.coverage.searches,
    fetches: data.coverage.fetches,
    distinctSources: data.coverage.distinctSources,
    summary: data.summary,
  }
}
