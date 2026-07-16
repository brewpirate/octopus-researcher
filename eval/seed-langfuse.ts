/**
 * P1 — seed the eval ladder into Langfuse as a Dataset (the migration of `ladder.ts`).
 *
 * Idempotent: each item uses its rung id (E0..E7) as the dataset-item id, so re-running
 * UPSERTS rather than duplicating. Run against the local self-hosted instance:
 *
 *   npx tsx --env-file=.env eval/seed-langfuse.ts
 *
 * Reads LANGFUSE_PUBLIC_KEY / LANGFUSE_SECRET_KEY / LANGFUSE_BASE_URL from the env.
 *
 * Ground-truth target goes in `expectedOutput` ({ answer } or { count }); everything the
 * scorers/gate need but that isn't the answer itself (scorer kind, traps, asOf, source,
 * gradeability, the expected-behaviour note) goes in `metadata`. Rungs with
 * `groundTruth: null` are seeded as OBSERVE-ONLY (no expectedOutput, gradeable=false) so
 * they are tracked but never gate until their ground truth is locked.
 *
 * NOTE: JSON-schema enforcement on the dataset is NOT set here — `@langfuse/client@5.9.1`
 * exposes no `inputSchema` on `createDataset`; add it via the Langfuse UI (or the raw
 * datasets API) once confirmed.
 */
import { LangfuseClient } from '@langfuse/client'
import { LADDER } from './ladder.ts'

const DATASET_NAME = 'octopus/eval-ladder'

const langfuse = new LangfuseClient()

async function seedLadderDataset(): Promise<void> {
  // Create the dataset. Tolerate a re-run: if it already exists, keep going and let the
  // item upserts do the work.
  try {
    await langfuse.createDataset({
      name: DATASET_NAME,
      description:
        'The E0–E7 discriminating eval ladder (migrated from eval/ladder.ts). ' +
        'Only rungs with locked ground truth gate; the rest are observe-only.',
      metadata: { source: 'eval/ladder.ts', generation: 'octopus-v2' },
    })
    console.log(`created dataset "${DATASET_NAME}"`)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.log(
      `dataset "${DATASET_NAME}" not created fresh (${message}); upserting items`,
    )
  }

  for (const rung of LADDER) {
    const groundTruth = rung.groundTruth
    const isGradeable = groundTruth !== null

    // expectedOutput carries only the gradeable target (answer or count). Undefined for
    // observe-only rungs.
    const expectedOutput = isGradeable
      ? {
          ...(groundTruth.answer !== undefined
            ? { answer: groundTruth.answer }
            : {}),
          ...(groundTruth.count !== undefined
            ? { count: groundTruth.count }
            : {}),
        }
      : undefined

    await langfuse.dataset.createItem({
      datasetName: DATASET_NAME,
      id: rung.id, // stable id -> idempotent upsert
      input: { subject: rung.question },
      expectedOutput,
      metadata: {
        rungId: rung.id,
        scorer: rung.scorer,
        answerType: rung.answerType,
        effort: rung.effort,
        gradeable: isGradeable,
        traps: groundTruth?.traps ?? [],
        asOf: groundTruth?.asOf ?? null,
        source: groundTruth?.source ?? null,
        expectedBehavior: rung.expected,
        notes: rung.notes ?? null,
      },
    })
    console.log(
      `seeded ${rung.id} — ${isGradeable ? 'gradeable' : 'observe-only'} (${rung.scorer})`,
    )
  }

  await langfuse.flush()
  console.log(`\ndone: ${LADDER.length} items in "${DATASET_NAME}"`)
}

await seedLadderDataset()
