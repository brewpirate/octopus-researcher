import type { ResearchRecord, SearchResult } from '../domain/types.ts'
import type { RetrievalProvider } from './retrieval.ts'

export type FixtureMode = 'normal' | 'count' | 'empty' | 'never-done'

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
      const rows =
        mode === 'count'
          ? [
              { name: 'Alice', party: 'R', vote: 'Yea' },
              { name: 'Bob', party: 'R', vote: 'Yea' },
              { name: 'Alice', party: 'R', vote: 'Yea' }, // duplicate -> distinct count must dedup
            ]
          : []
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
