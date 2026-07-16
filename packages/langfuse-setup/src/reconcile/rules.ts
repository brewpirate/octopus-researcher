import type { LangfuseAdminClient } from '../client.ts'
import type { RuleSpec } from '../manifest.ts'
import type { Change } from './types.ts'

const EVALUATOR_SCOPE = 'project'

interface FilterClause {
  column: string
  operator: string
  value: string[]
  type: string
}

function datasetFilter(datasetId: string | undefined): FilterClause[] {
  return datasetId === undefined
    ? []
    : [
        {
          column: 'datasetId',
          operator: 'any of',
          value: [datasetId],
          type: 'stringOptions',
        },
      ]
}

function mappingBody(
  spec: RuleSpec,
): Array<{ variable: string; source: string; jsonPath?: string }> {
  return spec.mapping.map((m) =>
    m.jsonPath === undefined
      ? { variable: m.variable, source: m.source }
      : { variable: m.variable, source: m.source, jsonPath: m.jsonPath },
  )
}

/** Create missing rules, PATCH drifted ones. Experiment rules filter by dataset id, so
 *  the dataset must exist first (resolved via datasetIdByName). Idempotent: an in-sync
 *  rule is skipped. */
export async function reconcileRules(
  client: LangfuseAdminClient,
  specs: readonly RuleSpec[],
  datasetIdByName: ReadonlyMap<string, string>,
): Promise<Change[]> {
  const existing = await client.listRules()
  const byName = new Map(existing.map((r) => [r.name, r] as const))
  const changes: Change[] = []
  for (const spec of specs) {
    let datasetId: string | undefined
    if (spec.datasetName !== undefined) {
      datasetId = datasetIdByName.get(spec.datasetName)
      if (datasetId === undefined) {
        throw new Error(
          `rule "${spec.name}": dataset "${spec.datasetName}" not found on the server (seed datasets first)`,
        )
      }
    }
    const filter = datasetFilter(datasetId)
    const mapping = mappingBody(spec)
    const desired = {
      target: spec.target,
      evaluator: { name: spec.evaluator, scope: EVALUATOR_SCOPE },
      enabled: spec.enabled,
      sampling: spec.sampling,
      filter,
      mapping,
    }
    const cur = byName.get(spec.name)
    if (cur === undefined) {
      await client.createRule({ name: spec.name, ...desired })
      changes.push({ resource: 'rule', name: spec.name, action: 'created' })
      continue
    }
    const drift =
      cur.target !== spec.target ||
      cur.enabled !== spec.enabled ||
      cur.sampling !== spec.sampling ||
      cur.evaluator?.name !== spec.evaluator ||
      JSON.stringify(cur.filter) !== JSON.stringify(filter) ||
      JSON.stringify(cur.mapping) !== JSON.stringify(mapping)
    if (!drift) {
      changes.push({ resource: 'rule', name: spec.name, action: 'skipped' })
      continue
    }
    await client.updateRule(cur.id, desired)
    changes.push({ resource: 'rule', name: spec.name, action: 'updated' })
  }
  return changes
}
