/**
 * Seed the SimpleQA factual-QA pool into Langfuse as dataset `octopus/simpleqa`.
 *
 * Source: OpenAI SimpleQA (simple-evals, MIT), vendored to src/eval/data/simpleqa-test-set.csv
 * (see src/eval/data/README.md). ~4.3k short-answer factual questions with gold answers. This
 * is a POOL to sample fact / honest-negative eval packs from — NOT a gate set to run
 * wholesale. Idempotent: item id = hash(problem) so re-running UPSERTS.
 *
 *   npx tsx --env-file=.env src/eval/seed-simpleqa.ts
 *
 * Freshness: SimpleQA is a ~2024 snapshot; some time-sensitive answers may have rotted.
 * `topic` / `answerType` ride in item metadata for stratified sampling; prefer immutable
 * facts when composing gate packs.
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { LangfuseClient } from '@langfuse/client'
import { parse } from 'csv-parse/sync'

const DATASET_NAME = 'octopus/simpleqa'
const CSV_PATH = 'src/eval/data/simpleqa-test-set.csv'
const UPSERT_CONCURRENCY = 20
const PROGRESS_EVERY = 500

interface SimpleQaRow {
  metadata: string
  problem: string
  answer: string
}

interface SimpleQaMeta {
  topic: string | null
  answerType: string | null
  urls: string[]
}

const langfuse = new LangfuseClient()

/** SimpleQA's `metadata` column is a Python-dict string (single-quoted), not JSON. Extract
 *  the fields we need with targeted regex rather than a fragile quote-swap + JSON.parse. */
function parseSimpleQaMeta(raw: string): SimpleQaMeta {
  const topicMatch = raw.match(/'topic':\s*'([^']*)'/)
  const answerTypeMatch = raw.match(/'answer_type':\s*'([^']*)'/)
  const urls = [...raw.matchAll(/'(https?:\/\/[^']+)'/g)].map(
    (match) => match[1] ?? '',
  )
  return {
    topic: topicMatch?.[1] ?? null,
    answerType: answerTypeMatch?.[1] ?? null,
    urls,
  }
}

async function seedSimpleQaDataset(): Promise<void> {
  const csvText = readFileSync(CSV_PATH, 'utf-8')
  const rows = parse(csvText, {
    columns: true,
    skip_empty_lines: true,
  }) as SimpleQaRow[]

  try {
    await langfuse.createDataset({
      name: DATASET_NAME,
      description:
        'OpenAI SimpleQA (simple-evals, MIT) — ~4.3k short-answer factual questions with ' +
        'gold answers. A POOL to sample fact/honest-negative eval packs from, not a gate ' +
        'set. ~2024 snapshot; verify freshness for time-sensitive items.',
      metadata: {
        pool: 'simpleqa',
        source: 'openai/simple-evals',
        license: 'MIT',
        itemCount: rows.length,
      },
    })
    console.log(`created dataset "${DATASET_NAME}"`)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.log(
      `dataset "${DATASET_NAME}" not created fresh (${message}); upserting items`,
    )
  }

  let upserted = 0
  for (let start = 0; start < rows.length; start += UPSERT_CONCURRENCY) {
    const chunk = rows.slice(start, start + UPSERT_CONCURRENCY)
    await Promise.all(
      chunk.map((row) => {
        const meta = parseSimpleQaMeta(row.metadata)
        const id = `sqa-${createHash('sha256').update(row.problem).digest('hex').slice(0, 16)}`
        return langfuse.dataset.createItem({
          datasetName: DATASET_NAME,
          id,
          input: { subject: row.problem },
          expectedOutput: { answer: row.answer },
          metadata: {
            pool: 'simpleqa',
            scorer: 'exact-match',
            gradeable: true,
            topic: meta.topic,
            answerType: meta.answerType,
            sourceUrls: meta.urls,
          },
        })
      }),
    )
    upserted += chunk.length
    if (upserted % PROGRESS_EVERY < UPSERT_CONCURRENCY) {
      console.log(`upserted ${upserted}/${rows.length}`)
    }
  }

  await langfuse.flush()
  console.log(`\ndone: ${rows.length} items in "${DATASET_NAME}"`)
}

await seedSimpleQaDataset()
