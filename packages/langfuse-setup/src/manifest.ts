/**
 * The declarative manifest — the single source of truth for a Langfuse project's
 * app-level state. Authored in TypeScript (datasets carry seeder functions), validated
 * with Zod for every part that hits the API. `provision` reconciles a running Langfuse
 * to match this; re-running is a no-op when nothing changed.
 */
import { z } from 'zod'

// --- LLM connections -------------------------------------------------------------------
// Upserted by `provider` (the stable id). The API key is never inlined — the manifest
// names the env var that holds it, so secrets stay out of version control.
export const connectionSpecSchema = z.object({
  provider: z.string().min(1),
  adapter: z.enum([
    'openai',
    'anthropic',
    'azure',
    'bedrock',
    'google-vertex-ai',
    'google-ai-studio',
  ]),
  baseURL: z.string().url().optional(),
  secretKeyEnv: z.string().min(1),
  customModels: z.array(z.string()).default([]),
  withDefaultModels: z.boolean().default(false),
  extraHeaderKeys: z.array(z.string()).default([]),
})
export type ConnectionSpec = z.infer<typeof connectionSpecSchema>

// --- Evaluators (LLM-as-judge) ---------------------------------------------------------
// `variables` are auto-derived by Langfuse from the {{placeholders}} in `prompt`.
export const evaluatorSpecSchema = z.object({
  name: z.string().min(1),
  prompt: z.string().min(1),
  dataType: z.enum(['NUMERIC', 'BOOLEAN', 'CATEGORICAL']).default('NUMERIC'),
  scoreDescription: z.string().min(1),
  reasoningDescription: z.string().min(1),
  modelProvider: z.string().min(1),
  model: z.string().min(1),
})
export type EvaluatorSpec = z.infer<typeof evaluatorSpecSchema>

// --- Evaluation rules ------------------------------------------------------------------
export const mappingSpecSchema = z.object({
  variable: z.string().min(1),
  source: z.enum([
    'input',
    'output',
    'expected_output',
    'experiment_item_metadata',
  ]),
  jsonPath: z.string().optional(),
})
export type MappingSpec = z.infer<typeof mappingSpecSchema>

export const ruleSpecSchema = z.object({
  name: z.string().min(1),
  evaluator: z.string().min(1),
  target: z.enum(['experiment', 'observation']).default('experiment'),
  datasetName: z.string().optional(),
  enabled: z.boolean().default(true),
  sampling: z.number().min(0).max(1).default(1),
  mapping: z.array(mappingSpecSchema).min(1),
})
export type RuleSpec = z.infer<typeof ruleSpecSchema>

// --- Datasets --------------------------------------------------------------------------
export interface DatasetItem {
  /** Stable id → idempotent upsert. A hash of the question makes re-seeds no-ops. */
  id?: string
  input: unknown
  expectedOutput?: unknown
  metadata?: Record<string, unknown>
}

export interface DatasetSpec {
  name: string
  description?: string
  metadata?: Record<string, unknown>
  /** Returns the items to upsert. Async so it can read a file or fetch a source. */
  items: () => Promise<DatasetItem[]> | DatasetItem[]
}

// --- Infra + target --------------------------------------------------------------------
export const infraSpecSchema = z.object({
  composeFile: z.string().default('packages/langfuse-setup/infra/compose.yaml'),
  envFile: z.string().optional(),
  healthUrl: z
    .string()
    .url()
    .default('http://127.0.0.1:3000/api/public/health'),
  readyTimeoutMs: z.number().int().positive().default(180_000),
})
export type InfraSpec = z.infer<typeof infraSpecSchema>

// Where `provision` connects to reconcile app resources. Env var NAMES, not values.
export const targetSpecSchema = z.object({
  baseUrlEnv: z.string().default('LANGFUSE_BASE_URL'),
  publicKeyEnv: z.string().default('LANGFUSE_PUBLIC_KEY'),
  secretKeyEnv: z.string().default('LANGFUSE_SECRET_KEY'),
})
export type TargetSpec = z.infer<typeof targetSpecSchema>

// --- Manifest --------------------------------------------------------------------------
export interface Manifest {
  infra: InfraSpec
  target: TargetSpec
  connections: ConnectionSpec[]
  evaluators: EvaluatorSpec[]
  rules: RuleSpec[]
  datasets: DatasetSpec[]
}

export interface ManifestInput {
  infra?: unknown
  target?: unknown
  connections?: unknown[]
  evaluators?: unknown[]
  rules?: unknown[]
  datasets?: DatasetSpec[]
}

/** Validate the declarative parts, check cross-references, and return a typed Manifest.
 *  Fails loudly on a dangling evaluator/connection reference — a config mistake, not a
 *  silent runtime surprise. */
export function defineManifest(input: ManifestInput): Manifest {
  const connections = z
    .array(connectionSpecSchema)
    .parse(input.connections ?? [])
  const evaluators = z.array(evaluatorSpecSchema).parse(input.evaluators ?? [])
  const rules = z.array(ruleSpecSchema).parse(input.rules ?? [])
  const infra = infraSpecSchema.parse(input.infra ?? {})
  const target = targetSpecSchema.parse(input.target ?? {})
  const datasets = input.datasets ?? []

  const providers = new Set(connections.map((c) => c.provider))
  for (const e of evaluators) {
    if (!providers.has(e.modelProvider)) {
      throw new Error(
        `evaluator "${e.name}" references unknown connection provider "${e.modelProvider}"`,
      )
    }
  }
  const evaluatorNames = new Set(evaluators.map((e) => e.name))
  for (const r of rules) {
    if (!evaluatorNames.has(r.evaluator)) {
      throw new Error(
        `rule "${r.name}" references unknown evaluator "${r.evaluator}"`,
      )
    }
    if (r.target === 'experiment' && r.datasetName === undefined) {
      throw new Error(
        `rule "${r.name}" targets experiments but names no dataset (datasetName)`,
      )
    }
  }
  return { infra, target, connections, evaluators, rules, datasets }
}
