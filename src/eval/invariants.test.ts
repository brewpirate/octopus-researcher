import { describe, expect, it } from 'vitest'
import type {
  ResearchRecord,
  ResearchResult,
} from '../mastra/schemas/research.schema.ts'
import { checkInvariants } from './invariants.ts'
import type { EvalRung } from './types.ts'

const rec = (
  url: string,
  over: Partial<ResearchRecord> = {},
): ResearchRecord => ({
  url,
  title: `Page ${url}`,
  snippet: '',
  fetched: true,
  content: '',
  rows: [],
  ...over,
})

const result = (over: Partial<ResearchResult> = {}): ResearchResult => ({
  subject: 'q',
  outcome: 'answered',
  summary: 'answer',
  records: [rec('https://a')],
  coverage: { searches: 1, fetches: 1, distinctSources: 1 },
  stopReason: 'coverage-met',
  iterations: 1,
  ...over,
})

const rung = (over: Partial<EvalRung> = {}): EvalRung => ({
  id: 'X',
  question: 'what is x',
  effort: 'low',
  answerType: 'fact',
  scorer: 'exact-match',
  groundTruth: null,
  expected: '',
  ...over,
})

describe('research invariants', () => {
  it('passes a clean answered result', () => {
    expect(checkInvariants(result(), rung())).toEqual([])
  })

  it('flags an answered result with an empty summary', () => {
    expect(checkInvariants(result({ summary: '  ' }), rung())).toContain(
      'answered with an empty summary',
    )
  })

  it('flags an answered result with zero records', () => {
    expect(checkInvariants(result({ records: [] }), rung())).toContain(
      'answered with zero records (fabrication risk)',
    )
  })

  it('flags a citation to a URL that was not fetched', () => {
    const r = result({ summary: 'see https://evil.example for details' })
    expect(
      checkInvariants(r, rung()).some((m) => m.includes('not fetched')),
    ).toBe(true)
  })

  it('accepts a citation to a fetched URL', () => {
    const r = result({ summary: 'per https://a it is so' })
    expect(checkInvariants(r, rung())).toEqual([])
  })

  it('does not accept an unfetched record as a citation source', () => {
    const r = result({
      summary: 'per https://a',
      records: [rec('https://a', { fetched: false })],
    })
    expect(
      checkInvariants(r, rung()).some((m) => m.includes('not fetched')),
    ).toBe(true)
  })

  it('flags a count-shaped answered result that skipped aggregation', () => {
    const r = result({
      records: [rec('https://a', { rows: [{ name: 'Alice' }] })],
    })
    expect(checkInvariants(r, rung({ question: 'how many x' }))).toContain(
      'count-shaped with tabular records but no aggregation',
    )
  })

  it('accepts a count-shaped answered result WITH aggregation', () => {
    const r = result({
      records: [rec('https://a', { rows: [{ name: 'Alice' }] })],
      aggregation: {
        keyColumn: 'name',
        count: 1,
        values: ['Alice'],
        sourceUrls: ['https://a'],
      },
    })
    expect(checkInvariants(r, rung({ question: 'how many x' }))).toEqual([])
  })

  it('flags records gathered with no stopReason (silent hang)', () => {
    expect(checkInvariants(result({ stopReason: '' }), rung())).toContain(
      'records gathered but no stopReason (possible silent hang)',
    )
  })
})
