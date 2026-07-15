import type { ResearchRecord, SearchResult } from '../domain/types.ts'

/**
 * Retrieval PORT (docs: glossary Port/Adapter, D6, principle 9).
 *
 * The control layer depends only on this interface — never on a concrete
 * engine or provider. The proven v1 KEEP layer (multi-provider search +
 * tiered fetch + CF-solve + #46 table extraction) is the intended adapter
 * behind it, dropped in once sourced. Until a real adapter is registered the
 * default fails LOUD (#8) rather than silently returning nothing.
 */
export interface RetrievalProvider {
  search(query: string): Promise<SearchResult[]>
  fetch(url: string): Promise<ResearchRecord>
}

let provider: RetrievalProvider | null = null

export function setRetrievalProvider(p: RetrievalProvider | null): void {
  provider = p
}

export function getRetrievalProvider(): RetrievalProvider {
  if (!provider) {
    throw new Error(
      'Retrieval provider not configured. Phase 2 pending: port the v1 KEEP ' +
        'retrieval layer (D6) or wire SearXNG/FlareSolverr, then call ' +
        'setRetrievalProvider(). Tests inject a fixture provider.',
    )
  }
  return provider
}
