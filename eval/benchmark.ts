/**
 * Benchmark runner (docs 10 Evaluation): runs eval rungs through the live research
 * pipeline via the shared harness, scores them, and prints the baseline signature
 * (answer-level verdict + run-level efficiency metrics).
 *
 * Run: node --env-file=.env eval/benchmark.ts [E0 E3 E7 ...]   (default: locked rungs)
 */

import { mastra } from '../src/mastra/index.ts'
import { runEvalRung } from './harness.ts'
import { LADDER } from './ladder.ts'

const requested: string[] = process.argv.slice(2)
const ids: string[] = requested.length > 0 ? requested : ['E0', 'E3', 'E7']
const rungs = LADDER.filter((rung) => ids.includes(rung.id))

console.log(
  `\n=== Baseline benchmark: ${rungs.map((rung) => rung.id).join(', ')} ===\n`,
)

for (const rung of rungs) {
  const result = await runEvalRung(mastra, rung)
  console.log(
    `${result.id}  [${result.scorer}]  ${result.verdict}  — ${result.reason}`,
  )
  console.log(
    `     run: outcome=${result.outcome} iters=${result.iterations} searches=${result.searches} fetches=${result.fetches} sources=${result.distinctSources} ${result.ms}ms`,
  )
  console.log(`     expected: ${result.expected}`)
  if (result.summary) {
    console.log(
      `     answer: ${result.summary.replace(/\s+/g, ' ').slice(0, 160)}\n`,
    )
  }
}

process.exit(0)
