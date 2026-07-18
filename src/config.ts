/**
 * Configuration loader + model resolution — the single source of tunable knobs.
 *
 * Values live in TOML (`config.defaults.toml`, committed + safe; `config.local.toml`,
 * gitignored + machine-specific), merged (local over defaults) and validated by the
 * tight schema in `config-schema.ts` at boot.
 *
 * SECRETS NEVER LIVE HERE. A provider carries `apiKeyEnv` — the NAME of an env var —
 * and the actual key is read from `process.env` only when a model is built. So the
 * committed defaults, and even a shared local config, never contain a credential.
 *
 * @see docs/11 Flows/Configuration.md — the TOML load/merge/resolve flow diagrams.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { parse as parseToml } from 'smol-toml'
import {
  CLAUDE_SDK_KIND,
  type Config,
  type ProviderDefinition,
  parseConfig,
  type ReportProfile,
  type Task,
} from './config-schema.ts'

export type {
  Config,
  ModelTask,
  ProviderDefinition,
  ReportProfile,
  Task,
} from './config-schema.ts'

const DEFAULTS_FILENAME = 'config.defaults.toml'
const LOCAL_FILENAME = 'config.local.toml'
/** Explicit override for where the config files live (deploys outside the repo). */
const CONFIG_DIR_ENV = 'DEEP_RESEARCH_CONFIG_DIR'

// TOML keys are written in camelCase for config FIELDS (maxSearcherSteps), so the
// TOML, the schema, and the TS shape all align with no key transformation. The
// DYNAMIC map keys are left exactly as authored on purpose: provider names
// (`local-qwen`) are referenced verbatim by [tasks], and quota keys (`web_search`,
// `agent-analyzer`) are matched against live tool names — transforming either would
// break the lookups.

/** Deep-merges `override` onto `base` (plain objects merge; other values replace). */
export function deepMerge(base: unknown, override: unknown): unknown {
  if (
    base &&
    override &&
    typeof base === 'object' &&
    typeof override === 'object' &&
    !Array.isArray(base) &&
    !Array.isArray(override)
  ) {
    const merged: Record<string, unknown> = { ...(base as object) }
    for (const [key, value] of Object.entries(override)) {
      merged[key] = deepMerge((base as Record<string, unknown>)[key], value)
    }
    return merged
  }
  return override
}

/**
 * Finds the directory holding `config.defaults.toml`. Honors `DEEP_RESEARCH_CONFIG_DIR`,
 * else walks UP from the current directory — which works under `tsx` (cwd is the
 * repo root) AND `mastra dev`/`start` (cwd is inside `.mastra/output`, still under
 * the repo), because the committed defaults sit at the repo root.
 */
function findConfigDir(): string {
  const override = process.env[CONFIG_DIR_ENV]?.trim()
  if (override) {
    return override
  }
  let directory = process.cwd()
  while (true) {
    if (existsSync(resolve(directory, DEFAULTS_FILENAME))) {
      return directory
    }
    const parent = dirname(directory)
    if (parent === directory) {
      throw new Error(
        `Could not find ${DEFAULTS_FILENAME} in any parent of ${process.cwd()}. ` +
          `Set ${CONFIG_DIR_ENV} to the directory that holds it.`,
      )
    }
    directory = parent
  }
}

function loadTomlFile(path: string): Record<string, unknown> {
  return parseToml(readFileSync(path, 'utf-8')) as Record<string, unknown>
}

/** Loads, merges, and validates the configuration. Throws an actionable error. */
function loadConfig(): Config {
  const configDir = findConfigDir()
  const defaults = loadTomlFile(resolve(configDir, DEFAULTS_FILENAME))
  const localPath = resolve(configDir, LOCAL_FILENAME)
  const hasLocal = existsSync(localPath)
  const merged = hasLocal
    ? deepMerge(defaults, loadTomlFile(localPath))
    : defaults
  const sourceLabel = hasLocal
    ? `${DEFAULTS_FILENAME} + ${LOCAL_FILENAME}`
    : DEFAULTS_FILENAME
  return parseConfig(merged, sourceLabel)
}

/** The validated configuration, loaded once at module init. */
export const config: Config = loadConfig()

// --- Resolution: config + env -> concrete models the agents can use. ---

/** A model handle Mastra's Agent accepts: a router string or a provider object. */
export type MastraModel =
  | string
  | ReturnType<ReturnType<typeof createOpenAICompatible>['chatModel']>

/** One entry in an agent's fallback chain (Mastra's `ModelWithRetries` shape). */
export interface ModelWithRetries {
  readonly model: MastraModel
  readonly maxRetries: number
}

function requireEnv(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) {
    throw new Error(
      `Missing env var ${name} (referenced by a provider's apiKeyEnv).`,
    )
  }
  return value
}

/** Looks up a provider definition by name, or throws (unreachable after validation,
 * but keeps the failure legible if a caller passes a bad name). */
export function getProvider(name: string): ProviderDefinition {
  const provider = config.providers[name]
  if (!provider) {
    throw new Error(`Unknown provider "${name}".`)
  }
  return provider
}

/**
 * Builds a Mastra model handle for a model-backed provider. Reads the API key from
 * the env var the provider names, so no secret is ever stored in the config object.
 * Throws for `claude-sdk`, which is agent-backed (judge only) — not a model.
 */
export function buildProviderModel(name: string): MastraModel {
  const provider = getProvider(name)
  if (provider.kind === CLAUDE_SDK_KIND) {
    throw new Error(
      `Provider "${name}" is ${CLAUDE_SDK_KIND} (agent-backed, judge only); it has no model handle.`,
    )
  }
  if (provider.kind === 'router') {
    // Mastra resolves "anthropic/claude-..." and reads the key from env itself;
    // we still require the named key so a missing one fails here, not deep in a call.
    requireEnv(provider.apiKeyEnv)
    return `${provider.provider}/${provider.model}`
  }
  const factory = createOpenAICompatible({
    name,
    baseURL: provider.baseUrl,
    apiKey: process.env[provider.apiKeyEnv]?.trim() || 'none',
  })
  return factory.chatModel(provider.model)
}

/**
 * Resolves a task to what an agent's `model` field accepts: a single model when
 * the chain has one provider, or a `ModelWithRetries[]` fallback chain when it has
 * several (Mastra tries them in order, advancing on error / provider quota).
 *
 * Accepts `judge` too (for the non-Claude judge path). If the judge is assigned a
 * `claude-sdk` provider, `buildProviderModel` throws — but the judge scorer only
 * calls this on the model path, taking the agent path for `claude-sdk`, so that
 * throw is never reached in practice.
 */
export function resolveModelChain(
  task: Task,
): MastraModel | ModelWithRetries[] {
  const chain = config.tasks[task]
  if (chain.length === 1) {
    return buildProviderModel(chain[0] as string)
  }
  return chain.map((name) => ({
    model: buildProviderModel(name),
    maxRetries: config.fallback.maxRetries,
  }))
}

/** The primary provider for a task (chain[0]) — its name and definition. */
export function primaryProvider(task: Task): {
  name: string
  definition: ProviderDefinition
} {
  const name = config.tasks[task][0] as string
  return { name, definition: getProvider(name) }
}

/**
 * Resolves a report profile by name (ADR 0024), falling back to the configured
 * default when `name` is undefined. Throws on an unknown name so a bad `profile`
 * input surfaces immediately rather than silently using the default.
 */
export function resolveReportProfile(name?: string): {
  name: string
  profile: ReportProfile
} {
  const resolvedName = name ?? config.reports.defaultProfile
  const profile = config.reports.profiles[resolvedName]
  if (!profile) {
    const known = Object.keys(config.reports.profiles).join(', ')
    throw new Error(
      `Unknown report profile "${resolvedName}". Defined profiles: ${known}.`,
    )
  }
  return { name: resolvedName, profile }
}
