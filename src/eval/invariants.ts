import type { ResearchResult } from '../mastra/schemas/research.schema.ts'
import type { EvalRung } from './types.ts'

const URL_RE = /https?:\/\/[^\s)\]]+/g

/**
 * Principle #7/#8 invariants over a terminal ResearchResult — the load-bearing
 * half of validation that ground-truth scorers can't see. These hold regardless
 * of whether the answer matched: a run may score PASS and still violate one (an
 * uncited claim, a count-shape that skipped aggregation, a silent empty). The
 * harness turns any violation into an ERROR. Pure + synchronous so it is
 * unit-testable without a live model run.
 *
 * Returns the list of violation messages (empty = clean).
 */
export function checkInvariants(
  result: ResearchResult,
  rung: EvalRung,
): string[] {
  const violations: string[] = []

  // 1. No silent empty (#8): an 'answered' result must carry a real answer, and
  //    an answer with zero records is a fabrication.
  if (result.outcome === 'answered' && result.summary.trim() === '') {
    violations.push('answered with an empty summary')
  }
  if (result.outcome === 'answered' && result.records.length === 0) {
    violations.push('answered with zero records (fabrication risk)')
  }

  // 2. Citation integrity (#8): every URL cited in the summary must trace to a
  //    record that was actually fetched. Aggregation summaries cite none (fine).
  const fetchedUrls = new Set(
    result.records.filter((r) => r.fetched).map((r) => r.url),
  )
  for (const raw of result.summary.match(URL_RE) ?? []) {
    const url = raw.replace(/[.,;]+$/, '')
    if (!fetchedUrls.has(url)) {
      violations.push(`cited a URL that was not fetched: ${url}`)
    }
  }

  // 3. Count-shape must aggregate (the v1 marquee bug): a count-shaped subject
  //    with tabular records may not be 'answered' without a code-computed count.
  const isCountShaped = /how many|number of|count of/i.test(rung.question)
  const hasTabular = result.records.some((r) => r.rows.length > 0)
  if (
    isCountShaped &&
    hasTabular &&
    result.outcome === 'answered' &&
    !result.aggregation
  ) {
    violations.push('count-shaped with tabular records but no aggregation')
  }

  // 4. No silent hang: a run that gathered records must record why it stopped.
  if (result.records.length > 0 && result.stopReason.trim() === '') {
    violations.push('records gathered but no stopReason (possible silent hang)')
  }

  return violations
}
