import type {
  ResearchRecord,
  SearchResult,
} from '../schemas/research.schema.ts'
import type { RetrievalProvider } from './retrieval.ts'

/**
 * The behavior a {@link createFixtureProvider} exhibits, each steering the loop to
 * one termination path: `normal` (coverage-met), `count` (aggregate fires),
 * `empty` (no-progress/honest-negative), `never-done` (hits the hard cap),
 * `same-name` (distinct-whole-row counting), `no-key` (aggregate refuses, no key column).
 */
export type FixtureMode =
  | 'normal'
  | 'count'
  | 'empty'
  | 'never-done'
  | 'same-name'
  | 'no-key'

/**
 * Deterministic fixture retrieval — for control-flow verification ONLY.
 * NOT a shipped tool. Lets the code-owned loop be exercised independent of the
 * data layer and models (principle 9). Modes drive the loop's termination paths:
 *   normal      -> 2 distinct sources  => coverage-met after 1 pass
 *   count       -> tabular rows        => aggregate gate fires
 *   empty       -> no results          => no-progress, honest-negative
 *   never-done  -> 1 repeating source  => never converges, hits the hard cap
 */
export function createFixtureProvider(
  mode: FixtureMode = 'normal',
): RetrievalProvider {
  return {
    async search(query: string): Promise<SearchResult[]> {
      if (mode === 'empty') return []
      if (mode === 'never-done') {
        return [
          {
            title: `Only result for ${query}`,
            url: 'https://example.org/same',
            snippet: '...',
          },
        ]
      }
      return [
        {
          title: `Result A for ${query}`,
          url: 'https://example.org/a',
          snippet: '...',
        },
        {
          title: `Result B for ${query}`,
          url: 'https://example.org/b',
          snippet: '...',
        },
      ]
    },
    async fetch(url: string): Promise<ResearchRecord> {
      let rows: Record<string, string>[] = []
      if (mode === 'count') {
        rows = [
          { name: 'Alice', party: 'R', vote: 'Yea' },
          { name: 'Bob', party: 'R', vote: 'Yea' },
          { name: 'Alice', party: 'R', vote: 'Yea' }, // true full-row dup -> dedups
        ]
      } else if (mode === 'same-name') {
        // Two DIFFERENT Alices (distinct district) must NOT collapse to one.
        rows = [
          { name: 'Alice', district: '1' },
          { name: 'Alice', district: '2' },
          { name: 'Bob', district: '3' },
        ]
      } else if (mode === 'no-key') {
        // Heterogeneous sources: no column shared across all rows -> fail loud.
        rows = url.endsWith('/a') ? [{ name: 'Alice' }] : [{ region: 'North' }]
      }
      const content = mode === 'empty' ? '' : `Fixture page content for ${url}.`
      return {
        url,
        title: `Page ${url}`,
        snippet: 'fixture',
        content,
        fetched: true,
        rows,
      }
    },
  }
}
