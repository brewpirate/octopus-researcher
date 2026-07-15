import { z } from 'zod'

/**
 * Domain types for the research pipeline. Framework-agnostic (principle 9):
 * these describe OUR data, independent of Mastra or any retrieval provider.
 */

// A code-captured artifact from a fetched page (docs: glossary "Record").
// Source of citations/counts. `fetched` guards citation-integrity (#8): a
// citation may only come from a record that was actually fetched + read.
export const recordSchema = z.object({
  url: z.string(),
  title: z.string(),
  snippet: z.string().default(''),
  fetched: z.boolean(),
  content: z.string().default(''),
  rows: z.array(z.record(z.string(), z.string())).default([]),
})
export type ResearchRecord = z.infer<typeof recordSchema>

export const searchResultSchema = z.object({
  title: z.string(),
  url: z.string(),
  snippet: z.string().default(''),
})
export type SearchResult = z.infer<typeof searchResultSchema>

export const coverageSchema = z.object({
  searches: z.number(),
  fetches: z.number(),
  distinctSources: z.number(),
})
export type Coverage = z.infer<typeof coverageSchema>

// Output of the code-gated aggregate step (docs: aggregate_records).
export const aggregationSchema = z.object({
  keyColumn: z.string(),
  count: z.number(),
  values: z.array(z.string()),
  sourceUrls: z.array(z.string()),
})
export type Aggregation = z.infer<typeof aggregationSchema>

// The terminal deliverable. `outcome: "none"` is a first-class result
// (#8 no-silent-empty), never an error.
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
export type ResearchResult = z.infer<typeof researchResultSchema>
