import { getTavilyClient } from '@mastra/tavily'
import type {
  ResearchRecord,
  SearchResult,
} from '../schemas/research.schema.ts'
import type { RetrievalProvider } from './retrieval.ts'

/**
 * Tavily adapter for the RetrievalProvider port (docs: Port/Adapter, D6).
 *
 * Boundary-safe: a first-party Mastra/Tavily client, no v1 code. `config` lists
 * `tavily` first in providerOrder and `.env` supplies TAVILY_API_KEY, so this is
 * the configured, keyed search path. It is one provider behind the port — the v1
 * KEEP layer (multi-provider rotation + #46 GFM table extraction + FlareSolverr
 * CF-solve) can replace/augment it without touching the control layer.
 *
 * KNOWN LIMIT (honest): Tavily returns prose/markdown, so `rows` stays empty —
 * the code-gated aggregate needs the v1 #46 table extraction to populate `rows`.
 * Until that lands, count-shaped subjects (E3/E4) get no code-computed count from
 * this adapter — exactly the baseline failure the eval ladder is built to expose.
 */
export function createTavilyProvider(apiKey: string): RetrievalProvider {
  const client = getTavilyClient({ apiKey })
  return {
    async search(query: string): Promise<SearchResult[]> {
      const response = await client.search(query, {
        searchDepth: 'basic',
        maxResults: 5,
      })
      return response.results.map((r) => ({
        title: r.title,
        url: r.url,
        snippet: r.content,
      }))
    },
    async fetch(url: string): Promise<ResearchRecord> {
      const response = await client.extract([url], { format: 'markdown' })
      const first = response.results[0]
      if (!first) {
        const failed = response.failedResults[0]
        throw new Error(
          `tavily extract failed for ${url}: ${failed?.error ?? 'no result returned'}`,
        )
      }
      return {
        url: first.url,
        title: first.title ?? url,
        snippet: '',
        content: first.rawContent,
        fetched: true,
        rows: [],
      }
    },
  }
}
