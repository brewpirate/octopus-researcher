import type {
  ResearchRecord,
  SearchResult,
} from '../schemas/research.schema.ts'

/**
 * Retrieval PORT (docs: glossary Port/Adapter, D6, principle 9).
 *
 * The control layer depends only on this interface — never on a concrete
 * engine or provider. The proven v1 KEEP layer (multi-provider search +
 * tiered fetch + CF-solve + #46 table extraction) is the intended adapter
 * behind it, dropped in once sourced. Until a real adapter is registered the
 * default fails LOUD (#8) rather than silently returning nothing.
 *
 * @see docs/11 Flows/Retrieval.md — the port/adapter architecture and the
 * query -> search -> fetch data-shape flow diagrams.
 */
export interface RetrievalProvider {
  /** Discover candidate sources for a subject. Returns metadata only — never cited. */
  search(query: string): Promise<SearchResult[]>
  /** Fetch and read one URL into a citable {@link ResearchRecord} (`fetched: true`). */
  fetch(url: string): Promise<ResearchRecord>
}

/** Module-level boot default provider; `null` until {@link setRetrievalProvider} runs. */
let provider: RetrievalProvider | null = null

/**
 * Register (or clear, with `null`) the boot-default retrieval provider. Called once
 * at app boot when a key is present; per-run injection via `requestContext` takes
 * precedence over this default (see `docs/11 Flows/Retrieval.md`).
 */
export function setRetrievalProvider(p: RetrievalProvider | null): void {
  provider = p
}

/**
 * Return the registered boot-default provider, or THROW if none is set. The throw is
 * a deliberate #8 fail-loud: a misconfigured retrieval layer must not silently yield
 * empty results. Tests inject a fixture provider per-run instead of relying on this.
 */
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
