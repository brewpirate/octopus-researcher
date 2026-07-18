import { Mastra } from '@mastra/core'
import { LangfuseExporter } from '@mastra/langfuse'
import { LibSQLStore } from '@mastra/libsql'
import { Observability } from '@mastra/observability'
import { synthesizerAgent } from './agents/synthesizer.agent.ts'
import { benchmarkRoutes } from './server/benchmark-site.ts'
import { createTavilyProvider } from './tools/retrieval.tavily.ts'
import { setRetrievalProvider } from './tools/retrieval.ts'
import { researchWorkflow } from './workflows/research.workflow.ts'

/**
 * Dev-only Langfuse tracing (docs D2). The exporter is wired ONLY when the
 * LANGFUSE_* env is present, and selected via `configSelector` — so a deployment
 * without those vars (or a future `production` config) never exports to Langfuse.
 * `runId` correlation rides `requestContextKeys: ["researchRunId"]`; the
 * SensitiveDataFilter is auto-applied (untrusted fetched content stays out of spans).
 *
 * @see docs/11 Flows/Observability.md — the trace/export data path and the
 * env-gating diagrams for this Observability wiring.
 */
const langfuseConfigured = Boolean(
  process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY,
)

/**
 * The application's Mastra instance — the composition root wiring the research
 * workflow, synthesizer agent, `/bench` dashboard routes, LibSQL storage, and
 * (only when Langfuse env is present) dev-time observability. Imported by the dev
 * server and by the eval harness to run the workflow.
 */
export const mastra = new Mastra({
  workflows: { researchWorkflow },
  agents: { synthesizer: synthesizerAgent },
  server: { apiRoutes: benchmarkRoutes },
  storage: new LibSQLStore({ id: 'octopus-storage', url: 'file:./octopus.db' }),
  ...(langfuseConfigured
    ? {
        observability: new Observability({
          configs: {
            development: {
              serviceName: 'octopus-researcher',
              requestContextKeys: ['researchRunId'],
              exporters: [
                new LangfuseExporter({
                  publicKey: process.env.LANGFUSE_PUBLIC_KEY,
                  secretKey: process.env.LANGFUSE_SECRET_KEY,
                  baseUrl: process.env.LANGFUSE_BASE_URL,
                  realtime: true,
                }),
              ],
            },
          },
          configSelector: (): string => 'development',
        }),
      }
    : {}),
})

// Register the default retrieval provider (docs D6, providerOrder: tavily first).
// Boundary-safe Tavily adapter behind the port; swap for the v1 KEEP layer later.
// Tests inject a fixture provider directly, so this app-level default is inert there.
if (process.env.TAVILY_API_KEY) {
  setRetrievalProvider(createTavilyProvider(process.env.TAVILY_API_KEY))
}
