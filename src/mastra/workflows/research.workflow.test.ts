import { RequestContext } from '@mastra/core/request-context'
import { describe, expect, it } from 'vitest'
import {
  type ResearchResult,
  researchResultSchema,
} from '../schemas/research.schema.ts'
import {
  createFixtureProvider,
  type FixtureMode,
} from '../tools/retrieval.fixture.ts'
import { MAX_ITERATIONS, researchWorkflow } from './research.workflow.ts'

// Provider is injected per-run via requestContext — no shared mutable module
// global, so nothing bleeds across tests even under parallel files (principle 9).
async function runResearch(
  subject: string,
  mode: FixtureMode,
): Promise<ResearchResult> {
  const run = await researchWorkflow.createRun()
  const requestContext = new RequestContext<unknown>([
    ['retrievalProvider', createFixtureProvider(mode)],
  ])
  const result = await run.start({ inputData: { subject }, requestContext })
  if (result.status !== 'success') {
    throw new Error(
      `workflow status=${result.status}: ${JSON.stringify(result)}`,
    )
  }
  return researchResultSchema.parse(result.result)
}

describe('code-owned research loop', () => {
  it('stops early when coverage is met (does not burn the cap)', async () => {
    const r = await runResearch('what is the capital of France', 'normal')
    expect(r.iterations).toBe(1)
    expect(r.stopReason).toBe('coverage-met')
    expect(r.outcome).toBe('partial')
    expect(r.records.length).toBeGreaterThan(0)
  })

  it('fires the code-gated aggregate on a count-shaped subject (full-row dedup)', async () => {
    const r = await runResearch(
      'how many Republican legislators voted Yea',
      'count',
    )
    expect(r.aggregation).toBeDefined()
    // A true full-row duplicate collapses; distinct entities = 2.
    expect(r.aggregation?.count).toBe(2)
    expect(r.aggregation?.values.slice().sort()).toEqual(['Alice', 'Bob'])
    expect(r.outcome).toBe('answered')
  })

  it('does NOT aggregate a non-count subject even when tabular rows ARE present', async () => {
    // count mode => rows are present, so the guard must be the subject-shape
    // discriminator, not the mere absence of rows (the old fig-leaf test).
    const r = await runResearch('describe the tradeoffs of HTMX', 'count')
    expect(r.aggregation).toBeUndefined()
  })

  it('counts distinct entities that share a key value (no name-collapse)', async () => {
    // Two different Alices (distinct district) must both count.
    const r = await runResearch('how many legislators are listed', 'same-name')
    expect(r.aggregation?.count).toBe(3)
  })

  it('fails loud (partial, no count) when sources share no key column', async () => {
    const r = await runResearch('how many things are there', 'no-key')
    expect(r.aggregation).toBeUndefined()
    expect(r.outcome).toBe('partial')
    expect(r.stopReason).toBe('aggregate-no-key')
  })

  it('never re-fetches a known URL: no-progress termination, no duplicate records', async () => {
    const r = await runResearch('an unresolvable question', 'never-done')
    expect(r.stopReason).toBe('no-progress')
    expect(r.iterations).toBeLessThan(MAX_ITERATIONS)
    expect(r.records.length).toBe(1)
  })

  it('never exceeds the hard iteration cap in any mode', async () => {
    for (const mode of [
      'normal',
      'count',
      'never-done',
      'empty',
    ] as FixtureMode[]) {
      const r = await runResearch('a question', mode)
      expect(r.iterations).toBeLessThanOrEqual(MAX_ITERATIONS)
    }
  })

  it('emits an honest-negative (never a silent empty) when nothing is found', async () => {
    const r = await runResearch('a subject with no sources', 'empty')
    expect(r.outcome).toBe('none')
    expect(r.records.length).toBe(0)
    expect(r.summary).toMatch(/honest-negative/i)
  })
})
