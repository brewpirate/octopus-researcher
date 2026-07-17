import type { LangfuseAdminClient } from '../client.ts'
import type { ConnectionSpec } from '../manifest.ts'
import type { Change } from './types.ts'

const sortedJson = (xs: readonly string[]): string =>
  JSON.stringify([...xs].sort())

/** Upsert LLM connections by `provider`. The API only exposes a masked key, so a pure
 *  secret rotation isn't detectable as drift — change any other field (or delete the
 *  connection) to force a re-push. Non-secret drift re-sends the full config + key. */
export async function reconcileConnections(
  client: LangfuseAdminClient,
  specs: readonly ConnectionSpec[],
  env: Record<string, string | undefined>,
): Promise<Change[]> {
  const existing = await client.listConnections()
  const byProvider = new Map(existing.map((c) => [c.provider, c] as const))
  const changes: Change[] = []
  for (const spec of specs) {
    const secret = env[spec.secretKeyEnv]
    if (!secret) {
      throw new Error(
        `connection "${spec.provider}": env var ${spec.secretKeyEnv} is unset or empty`,
      )
    }
    const cur = byProvider.get(spec.provider)
    const drift =
      !cur ||
      cur.adapter !== spec.adapter ||
      (cur.baseURL ?? undefined) !== spec.baseURL ||
      cur.withDefaultModels !== spec.withDefaultModels ||
      sortedJson(cur.customModels) !== sortedJson(spec.customModels) ||
      sortedJson(cur.extraHeaderKeys) !== sortedJson(spec.extraHeaderKeys)
    if (!drift) {
      changes.push({
        resource: 'connection',
        name: spec.provider,
        action: 'skipped',
      })
      continue
    }
    await client.upsertConnection({
      provider: spec.provider,
      adapter: spec.adapter,
      secretKey: secret,
      baseURL: spec.baseURL,
      customModels: spec.customModels,
      withDefaultModels: spec.withDefaultModels,
      extraHeaderKeys: spec.extraHeaderKeys,
    })
    changes.push({
      resource: 'connection',
      name: spec.provider,
      action: cur ? 'updated' : 'created',
    })
  }
  return changes
}
