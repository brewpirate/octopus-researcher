import type { LangfuseAdminClient } from '../client.ts'
import type { DatasetItem, DatasetSpec } from '../manifest.ts'
import type { Change } from './types.ts'

const UPSERT_CONCURRENCY = 10

async function upsertInBatches(
  client: LangfuseAdminClient,
  datasetName: string,
  items: readonly DatasetItem[],
): Promise<void> {
  for (let i = 0; i < items.length; i += UPSERT_CONCURRENCY) {
    const batch = items.slice(i, i + UPSERT_CONCURRENCY)
    await Promise.all(
      batch.map((item) =>
        client.datasets.dataset.createItem({
          datasetName,
          id: item.id,
          input: item.input,
          expectedOutput: item.expectedOutput,
          metadata: item.metadata,
        }),
      ),
    )
  }
}

/** Ensure each dataset exists, then upsert its items (idempotent on stable item ids).
 *  Manifest datasets should be curated sets (e.g. a gate ladder); large sampling pools
 *  belong in dedicated on-demand seed scripts, not in every provision. */
export async function reconcileDatasets(
  client: LangfuseAdminClient,
  specs: readonly DatasetSpec[],
): Promise<Change[]> {
  const changes: Change[] = []
  for (const spec of specs) {
    try {
      await client.datasets.createDataset({
        name: spec.name,
        description: spec.description,
        metadata: spec.metadata,
      })
    } catch {
      // Already exists — createDataset is not idempotent, but items are upserted next.
    }
    const items = await spec.items()
    await upsertInBatches(client, spec.name, items)
    changes.push({
      resource: 'dataset',
      name: spec.name,
      action: items.length > 0 ? 'updated' : 'skipped',
      detail: `${items.length} items upserted`,
    })
  }
  return changes
}
