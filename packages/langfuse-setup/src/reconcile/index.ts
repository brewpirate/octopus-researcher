import type { LangfuseAdminClient } from '../client.ts'
import type { Manifest } from '../manifest.ts'
import { reconcileConnections } from './connections.ts'
import { reconcileDatasets } from './datasets.ts'
import { reconcileEvaluators } from './evaluators.ts'
import { reconcileRules } from './rules.ts'
import type { Change } from './types.ts'

export type { Change, ChangeAction } from './types.ts'

export interface ProvisionOptions {
  /** Env source for connection secrets. Defaults to `process.env`. */
  env?: Record<string, string | undefined>
}

/** Reconcile a running Langfuse to match the manifest.
 *
 * Order is load-bearing: connections before evaluators (a judge needs its model), and
 * datasets before rules (experiment rules filter by dataset id). Idempotent — a second
 * run with an unchanged manifest reports every resource as "skipped".
 */
export async function provision(
  client: LangfuseAdminClient,
  manifest: Manifest,
  options: ProvisionOptions = {},
): Promise<Change[]> {
  // biome-ignore lint/style/noProcessEnv: a provisioner reads connection secrets from the environment by design; callers may override via options.env.
  const env = options.env ?? process.env
  const changes: Change[] = []
  changes.push(
    ...(await reconcileConnections(client, manifest.connections, env)),
  )
  changes.push(...(await reconcileEvaluators(client, manifest.evaluators)))
  changes.push(...(await reconcileDatasets(client, manifest.datasets)))

  const datasets = await client.listDatasets()
  const datasetIdByName = new Map(datasets.map((d) => [d.name, d.id] as const))
  changes.push(
    ...(await reconcileRules(client, manifest.rules, datasetIdByName)),
  )
  return changes
}
