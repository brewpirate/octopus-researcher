import { z } from 'zod'

/**
 * Core pipeline schemas — the research system's boundary data contracts.
 *
 * This `src/mastra/schemas/` folder is the central home for the research
 * pipeline's Zod schemas (moved here from the old `domain/types.ts`); new
 * cross-step / cross-module pipeline contracts belong here, not scattered in
 * the module that first happens to use them. (Process-level config lives apart
 * in `src/config-schema.ts`; package-local schemas stay in their package.)
 *
 * Framework-agnostic (principle 9): these describe OUR data, independent of
 * Mastra or any retrieval provider. Every type is INFERRED from its schema
 * (zod-schemas rule), never hand-written alongside it.
 *
 * Data-flow context: see `docs/11 Flows/Research Workflow.md` — these schemas
 * are the payloads on the edges of that diagram.
 */

/**
 * A code-captured artifact from a fetched page (docs: glossary "Record"), and the
 * sole source of citations/counts. `fetched` guards citation-integrity (#8): a
 * citation may only come from a record that was actually fetched + read.
 */
export const recordSchema = z.object({
  url: z.string(),
  title: z.string(),
  snippet: z.string().default(''),
  fetched: z.boolean(),
  content: z.string().default(''),
  rows: z.array(z.record(z.string(), z.string())).default([]),
})
/** A fetched, citable page record — inferred from {@link recordSchema}. */
export type ResearchRecord = z.infer<typeof recordSchema>

/**
 * One search-result hit: discovery metadata only, never cited. The loop reads
 * `url` to decide what to fetch and which sources it has already seen.
 */
export const searchResultSchema = z.object({
  title: z.string(),
  url: z.string(),
  snippet: z.string().default(''),
})
/** A single search hit — inferred from {@link searchResultSchema}. */
export type SearchResult = z.infer<typeof searchResultSchema>

/**
 * Per-run retrieval effort counters: how many searches and fetches ran and how
 * many distinct sources were reached (the coverage-met termination signal).
 */
export const coverageSchema = z.object({
  searches: z.number(),
  fetches: z.number(),
  distinctSources: z.number(),
})
/** Retrieval effort counters — inferred from {@link coverageSchema}. */
export type Coverage = z.infer<typeof coverageSchema>

/**
 * Output of the code-gated aggregate step (docs: aggregate_records): a
 * code-computed distinct count over tabular records, carrying the key column
 * used and the source URLs it was computed from. The count never comes from a model.
 */
export const aggregationSchema = z.object({
  keyColumn: z.string(),
  count: z.number(),
  values: z.array(z.string()),
  sourceUrls: z.array(z.string()),
})
/** A code-computed distinct-count result — inferred from {@link aggregationSchema}. */
export type Aggregation = z.infer<typeof aggregationSchema>

/**
 * The terminal deliverable of the research workflow. `outcome: "none"` is a
 * first-class result (#8 no-silent-empty), never an error; `aggregation` is
 * present only when the code-gated count step fired.
 */
export const researchResultSchema = z.object({
  subject: z.string(),
  outcome: z.enum(['answered', 'partial', 'none']),
  summary: z.string(),
  records: z.array(recordSchema),
  coverage: coverageSchema,
  aggregation: aggregationSchema.optional(),
  stopReason: z.string(),
  iterations: z.number(),
})
/** The terminal research result — inferred from {@link researchResultSchema}. */
export type ResearchResult = z.infer<typeof researchResultSchema>
