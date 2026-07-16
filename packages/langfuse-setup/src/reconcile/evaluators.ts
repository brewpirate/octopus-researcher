import type { ApiEvaluator, LangfuseAdminClient } from '../client.ts'
import type { EvaluatorSpec } from '../manifest.ts'
import type { Change } from './types.ts'

function payload(spec: EvaluatorSpec): unknown {
  return {
    name: spec.name,
    type: 'llm_as_judge',
    prompt: spec.prompt,
    outputDefinition: {
      dataType: spec.dataType,
      reasoning: { description: spec.reasoningDescription },
      score: { description: spec.scoreDescription },
    },
    modelConfig: { provider: spec.modelProvider, model: spec.model },
  }
}

/** Create evaluators that are missing or whose config drifted. Langfuse versions
 *  evaluators by name, so a drifted evaluator becomes a NEW version (old runs keep
 *  their version); unchanged evaluators are left alone (no gratuitous version bump). */
export async function reconcileEvaluators(
  client: LangfuseAdminClient,
  specs: readonly EvaluatorSpec[],
): Promise<Change[]> {
  const existing = await client.listEvaluators()
  const latest = new Map<string, ApiEvaluator>()
  for (const e of existing) {
    const cur = latest.get(e.name)
    if (!cur || e.version > cur.version) latest.set(e.name, e)
  }
  const changes: Change[] = []
  for (const spec of specs) {
    const cur = latest.get(spec.name)
    if (cur === undefined) {
      await client.createEvaluator(payload(spec))
      changes.push({
        resource: 'evaluator',
        name: spec.name,
        action: 'created',
        detail: 'v1',
      })
      continue
    }
    const drift =
      cur.type !== 'llm_as_judge' ||
      cur.prompt !== spec.prompt ||
      cur.outputDefinition.dataType !== spec.dataType ||
      cur.outputDefinition.reasoning.description !==
        spec.reasoningDescription ||
      cur.outputDefinition.score.description !== spec.scoreDescription ||
      cur.modelConfig.provider !== spec.modelProvider ||
      cur.modelConfig.model !== spec.model
    if (!drift) {
      changes.push({
        resource: 'evaluator',
        name: spec.name,
        action: 'skipped',
      })
      continue
    }
    await client.createEvaluator(payload(spec))
    changes.push({
      resource: 'evaluator',
      name: spec.name,
      action: 'updated',
      detail: `new version (was v${cur.version})`,
    })
  }
  return changes
}
