/**
 * Configuration schema — the TIGHT Zod contract for the config, with NO I/O.
 *
 * Kept separate from `config.ts` (which reads files at import) so the schema can be
 * unit-tested against crafted objects without touching the real TOML or the model
 * SDK. Tightness comes from three things:
 *   - `.strict()` on every object: an unknown/misspelled key is a hard error.
 *   - a discriminated union on provider `kind`: each kind has exactly its fields.
 *   - `superRefine` referential integrity: every provider a task names must exist,
 *     and the agent-backed `claude-sdk` provider is judge-only.
 *
 * @see docs/11 Flows/Configuration.md — the load -> validate -> resolve flow
 * and the secret-handling (env-var-name) diagrams.
 */
import { z } from 'zod'

/** The research tasks a model (or model chain) is assigned to. */
export const MODEL_TASKS = [
  'searcher',
  'analyzer',
  'evaluator',
  'synthesizer',
] as const
/** A research task a model (or chain) is assigned to: searcher / analyzer / evaluator / synthesizer. */
export type ModelTask = (typeof MODEL_TASKS)[number]

/** All assignable tasks — the model tasks plus the agent-backed judge. */
export const ALL_TASKS = [...MODEL_TASKS, 'judge'] as const
/** Any assignable task — a {@link ModelTask} plus the agent-backed `judge`. */
export type Task = (typeof ALL_TASKS)[number]

/** The agent-backed provider kind — a Claude subscription, valid for judge only. */
export const CLAUDE_SDK_KIND = 'claude-sdk'

/**
 * The web-search backends the dispatcher knows about. These are the ONLY valid
 * keys for `[search.providers.<id>]` and the only values `search.providerOrder`
 * accepts — each must match a provider's stable `id` in `lib/search-providers/`,
 * so a mismatched name (e.g. `tav` instead of `tavily`) is a load-time error
 * rather than a silently-ignored config block.
 */
export const SEARCH_PROVIDER_IDS = [
  'tavily',
  'brave',
  'searxng',
  'ddg',
] as const
/** A supported search provider id: `tavily` / `brave` / `searxng` / `ddg`. */
export type SearchProviderId = (typeof SEARCH_PROVIDER_IDS)[number]

/**
 * The one search provider whose credential is a non-secret base URL rather than
 * an api key, so it may carry that URL inline via `[search.providers.searxng]
 * baseUrl` instead of naming an env var. For every other provider the credential
 * is a secret that must stay in .env — the superRefine below enforces that split.
 */
const INLINE_BASE_URL_PROVIDER_ID: SearchProviderId = 'searxng'

const openAICompatibleProviderSchema = z
  .object({
    kind: z.literal('openai-compatible'),
    baseUrl: z.string().url('baseUrl must be a URL (e.g. http://host:8080/v1)'),
    model: z.string().min(1),
    apiKeyEnv: z
      .string()
      .min(1, 'apiKeyEnv must name an env var (not the key)'),
  })
  .strict()

const routerProviderSchema = z
  .object({
    kind: z.literal('router'),
    provider: z.string().min(1, 'router provider slug, e.g. "anthropic"'),
    model: z.string().min(1),
    apiKeyEnv: z
      .string()
      .min(1, 'apiKeyEnv must name an env var (not the key)'),
  })
  .strict()

const claudeSdkProviderSchema = z
  .object({
    kind: z.literal(CLAUDE_SDK_KIND),
    model: z.string().min(1).optional(),
  })
  .strict()

const providerSchema = z.discriminatedUnion('kind', [
  openAICompatibleProviderSchema,
  routerProviderSchema,
  claudeSdkProviderSchema,
])
/** A validated provider entry (discriminated union on `kind`), inferred from the provider schema. */
export type ProviderDefinition = z.infer<typeof providerSchema>

/** A task's provider chain: primary first, then fallbacks. At least one entry. */
const taskChainSchema = z
  .array(z.string().min(1))
  .min(1, 'a task needs at least one provider')

const positiveInt = z.number().int().positive()

/**
 * Log levels shared by the console/file logger and the DuckDB observability sink,
 * most- to least-verbose. This is the INTERSECTION of what both sinks accept
 * (verified against the installed types): the Pino logger allows `silent` but not
 * `fatal`; the observability sink allows `fatal` but not `silent`; neither allows
 * `trace`. So one shared enum stays type-valid for both. The feature is about
 * turning verbosity UP, where `debug` is already the most verbose, so dropping the
 * two low-verbosity outliers (`silent`/`fatal`) costs nothing here.
 */
const LOG_LEVELS = ['debug', 'info', 'warn', 'error'] as const
const logLevelSchema = z.enum(LOG_LEVELS)

/**
 * A report profile (ADR 0024): the ordered section headings the report must
 * contain, plus profile-specific writing instructions. The MVP ships one profile
 * (`standard`); more (business, technical-with-code) are added here later with no
 * code change. `sections` are the exact `##` headings the Synthesizer must emit,
 * in order.
 */
const reportProfileSchema = z
  .object({
    description: z.string().min(1).optional(),
    sections: z
      .array(z.string().min(1))
      .min(1, 'a report profile needs at least one section'),
    instructions: z.string().min(1),
  })
  .strict()
/** A report profile: the ordered section headings a report must contain, plus its instructions. */
export type ReportProfile = z.infer<typeof reportProfileSchema>

/**
 * One `[search.providers.<id>]` entry. A provider is wired one of two ways:
 *   - `apiKeyEnv` — names the env var holding a SECRET (api key, or searxng's URL
 *     if you prefer to keep it in .env); the value stays out of committed config.
 *   - `baseUrl` — a non-secret URL inline; allowed only for searxng (guarded by
 *     the superRefine on configSchema).
 * Exactly one path is required — an empty entry is a config mistake, not a no-op.
 */
const searchProviderCredentialSchema = z
  .object({
    apiKeyEnv: z
      .string()
      .min(1, 'apiKeyEnv must name an env var (not the key)')
      .optional(),
    baseUrl: z
      .string()
      .url('baseUrl must be a URL (e.g. http://localhost:8888)')
      .optional(),
  })
  .strict()
  .refine(
    (entry) => entry.apiKeyEnv !== undefined || entry.baseUrl !== undefined,
    'set apiKeyEnv (secret providers) or baseUrl (searxng)',
  )

/**
 * The tight Zod contract for the whole configuration tree (`paths`, `providers`,
 * `tasks`, `loop`, `logging`, `quotas`, `search`, `fallback`, `fetch`, `reports`).
 * `.strict()` throughout: an unknown key is a hard error. Its inferred type is {@link Config}.
 */
export const configSchema = z
  .object({
    paths: z
      .object({
        // The single root everything writes under (per-run workspaces, the
        // LibSQL/DuckDB stores, logs). A leading `~` expands to the home dir.
        dataHome: z.string().min(1),
        // Where filed reports are written (ADR 0024). Relative values resolve
        // under dataHome; a leading `~` or an absolute path is used as-is.
        reportsDir: z.string().min(1),
      })
      .strict(),
    providers: z
      .record(z.string().min(1), providerSchema)
      .refine((record) => Object.keys(record).length > 0, {
        message: 'define at least one [providers.<name>]',
      }),
    tasks: z
      .object({
        searcher: taskChainSchema,
        analyzer: taskChainSchema,
        evaluator: taskChainSchema,
        synthesizer: taskChainSchema,
        judge: taskChainSchema,
      })
      .strict(),
    loop: z
      .object({
        maxResearchIterations: positiveInt,
        maxSearcherSteps: positiveInt,
        maxSynthesizeSteps: positiveInt,
        maxAnalyzerSteps: positiveInt,
        maxAnalyzerDelegations: positiveInt,
        maxCoverageLines: positiveInt,
      })
      .strict(),
    // Telemetry verbosity: the two log-sink levels plus two trace-detail knobs.
    // Wired in index.ts into the PinoLogger and the Observability config. The whole
    // section is OPTIONAL — each field carries its conservative default HERE (the
    // schema is the single source of truth), so a config that omits `[logging]`
    // (the committed default) keeps current behavior. Raise any subset in
    // config.local.toml for a more verbose debugging session.
    logging: z
      .object({
        // PinoLogger console + file sink (mastra.log). Already the most verbose.
        consoleFileLevel: logLevelSchema.default('debug'),
        // DuckDB observability log sink. Default kept above the file sink so the
        // queryable store stays free of debug noise; set 'debug' for debug logs
        // correlated with traces in the store.
        observabilityLevel: logLevelSchema.default('info'),
        // Capture Mastra's INTERNAL framework spans in traces — much richer trace
        // detail, higher volume. Off by default.
        includeInternalSpans: z.boolean().default(false),
        // Request-context keys attached to every span as queryable attributes.
        // e.g. ["researchRunId"] makes traces filterable by our internal run id
        // (the built-in trace routes otherwise key only by the Mastra engine runId).
        requestContextKeys: z.array(z.string().min(1)).default([]),
      })
      .strict()
      // `.prefault({})` (not `.default`): an omitted section is parsed as `{}` THROUGH
      // this schema, so each field's default above applies. `.default` would return
      // the value as-is (unparsed), yielding `{}` with undefined fields.
      .prefault({}),
    quotas: z.record(z.string().min(1), z.number().int().nonnegative()),
    search: z
      .object({
        providerOrder: z.array(z.enum(SEARCH_PROVIDER_IDS)),
        maxResults: positiveInt,
        // Per-provider credential wiring. A secret provider names the env var
        // holding its api key via `apiKeyEnv` — the secret value stays in .env,
        // never in committed config. searxng is the exception: its credential is
        // a non-secret base URL, so it may carry that URL inline via `baseUrl`
        // (see searchProviderCredentialSchema and the superRefine guard). Optional
        // — a provider with no entry falls back to its built-in default env var.
        // partialRecord (not record): an enum-keyed `record` would demand EVERY
        // id be present; here each entry is optional and only known ids are valid.
        providers: z
          .partialRecord(
            z.enum(SEARCH_PROVIDER_IDS),
            searchProviderCredentialSchema,
          )
          .optional(),
      })
      .strict(),
    fallback: z
      .object({
        // Retries against ONE provider before advancing to the next in a chain.
        maxRetries: z.number().int().nonnegative(),
      })
      .strict(),
    fetch: z
      .object({
        // Tier-2 retrieval: a self-hosted FlareSolverr instance that solves the
        // Cloudflare JS challenge tier-1 (plain fetch) cannot. Off by default so
        // the shareable stack works without the extra container running; flip
        // `enabled = true` (and `npm run flaresolverr:up`) to turn tier-2 on.
        // FlareSolverr is retrieval only — it returns solved HTML, which flows
        // through the same extraction pipeline as tier-1 (issue #44).
        flaresolverr: z
          .object({
            enabled: z.boolean(),
            url: z
              .string()
              .url(
                'url must be the FlareSolverr endpoint (e.g. http://localhost:8191)',
              ),
            // How long FlareSolverr waits for the challenge to clear before it
            // gives up on one URL. Passed through as its `maxTimeout` (ms).
            maxTimeoutMs: positiveInt,
          })
          .strict(),
      })
      .strict(),
    reports: z
      .object({
        // Which profile a run uses when the caller does not name one.
        defaultProfile: z.string().min(1),
        profiles: z
          .record(z.string().min(1), reportProfileSchema)
          .refine((record) => Object.keys(record).length > 0, {
            message: 'define at least one [reports.profiles.<name>]',
          }),
      })
      .strict(),
  })
  .strict()
  .superRefine((config, context) => {
    for (const task of ALL_TASKS) {
      for (const providerName of config.tasks[task]) {
        const provider = config.providers[providerName]
        if (!provider) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['tasks', task],
            message: `task "${task}" references unknown provider "${providerName}"`,
          })
          continue
        }
        if (provider.kind === CLAUDE_SDK_KIND && task !== 'judge') {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['tasks', task],
            message: `provider "${providerName}" is ${CLAUDE_SDK_KIND} (judge only), cannot back task "${task}"`,
          })
        }
      }
    }
    // Inline `baseUrl` is only meaningful for searxng, whose credential is a
    // non-secret URL. Every other provider's credential is a secret that MUST
    // stay in .env via apiKeyEnv — reject an inline baseUrl to hold that boundary.
    for (const [providerId, entry] of Object.entries(
      config.search.providers ?? {},
    )) {
      if (
        entry?.baseUrl !== undefined &&
        providerId !== INLINE_BASE_URL_PROVIDER_ID
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['search', 'providers', providerId, 'baseUrl'],
          message: `baseUrl is only allowed for "${INLINE_BASE_URL_PROVIDER_ID}" (a non-secret URL); "${providerId}" must use apiKeyEnv`,
        })
      }
    }
    // The default report profile must be one that is actually defined.
    if (!config.reports.profiles[config.reports.defaultProfile]) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['reports', 'defaultProfile'],
        message: `defaultProfile "${config.reports.defaultProfile}" is not defined in [reports.profiles]`,
      })
    }
  })

/** The fully validated configuration tree — inferred from {@link configSchema}. */
export type Config = z.infer<typeof configSchema>

/**
 * Validates a raw (already-merged) config object, returning the typed config or
 * throwing an error that lists every problem with its path — so a bad TOML edit
 * says exactly what and where.
 */
export function parseConfig(raw: unknown, sourceLabel: string): Config {
  const result = configSchema.safeParse(raw)
  if (result.success) {
    return result.data
  }
  const issues = result.error.issues
    .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
    .join('\n')
  throw new Error(`Invalid configuration (${sourceLabel}):\n${issues}`)
}
