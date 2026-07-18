/**
 * Octopus's Langfuse-as-code manifest — the declarative source of truth for this
 * project's LLM connection, LLM-as-judge evaluators, evaluation rules, and the eval-ladder
 * dataset. Replaces the imperative API calls that previously lived only in a session
 * transcript. Reconcile with:
 *
 *   npm run langfuse:provision     # app resources only (running instance)
 *   npm run langfuse:setup         # docker up + provision (from scratch)
 *
 * The SimpleQA pool (~4.3k items) is intentionally NOT here — it stays in
 * `src/eval/seed-simpleqa.ts` as an on-demand seeder, not part of every reconcile.
 */
import { type DatasetItem, defineManifest, type Manifest } from 'langfuse-setup'
import { LADDER } from './ladder.ts'

const OPENROUTER = 'openrouter'
const JUDGE_MODEL = 'openai/gpt-4.1-mini'
const LADDER_DATASET = 'octopus/eval-ladder'

/** Ladder rungs → dataset items (stable id per rung → idempotent upsert). Mirrors the
 *  metadata shape the experiment harness parses back into an EvalRung. */
function ladderItems(): DatasetItem[] {
  return LADDER.map((rung) => {
    const gt = rung.groundTruth
    const gradeable = gt !== null
    const expectedOutput = gradeable
      ? {
          ...(gt.answer !== undefined ? { answer: gt.answer } : {}),
          ...(gt.count !== undefined ? { count: gt.count } : {}),
        }
      : undefined
    return {
      id: rung.id,
      input: { subject: rung.question },
      expectedOutput,
      metadata: {
        rungId: rung.id,
        scorer: rung.scorer,
        answerType: rung.answerType,
        effort: rung.effort,
        gradeable,
        traps: gt?.traps ?? [],
        asOf: gt?.asOf ?? null,
        source: gt?.source ?? null,
        expectedBehavior: rung.expected,
        notes: rung.notes ?? null,
      },
    }
  })
}

/**
 * The default-exported Langfuse manifest: infra target, the OpenRouter judge
 * connection, the three LLM-as-judge evaluators, their evaluation rules, and the
 * eval-ladder dataset — all declarative, reconciled by `langfuse-setup`.
 */
const manifest: Manifest = defineManifest({
  infra: {
    composeFile: 'docker/langfuse/compose.yaml',
    envFile: '.env',
  },
  connections: [
    {
      provider: OPENROUTER,
      adapter: 'openai',
      baseURL: 'https://openrouter.ai/api/v1',
      secretKeyEnv: 'OPENROUTER_API_KEY',
      customModels: [JUDGE_MODEL],
      withDefaultModels: false,
    },
  ],
  evaluators: [
    {
      name: 'octopus-answer-quality',
      modelProvider: OPENROUTER,
      model: JUDGE_MODEL,
      dataType: 'NUMERIC',
      prompt: `Grade a research assistant answer for overall QUALITY on a 0.0-1.0 scale: completeness (covers the key facts the question needs), directness (leads with a direct answer), and sourcing (claims are attributable). Do not reward verbosity.

Question: {{question}}
Answer: {{answer}}
Reference answer (may be partial/empty): {{ground_truth}}

Return a numeric score in [0,1] and one-sentence reasoning.`,
      reasoningDescription: 'One sentence justifying the quality judgment.',
      scoreDescription: 'Overall answer quality, 0 (poor) to 1 (excellent).',
    },
    {
      name: 'octopus-faithfulness',
      modelProvider: OPENROUTER,
      model: JUDGE_MODEL,
      dataType: 'NUMERIC',
      prompt: `Assess FAITHFULNESS: are the factual claims in the answer supported by its cited sources? Score 1.0 if every substantive claim is grounded in the sources; lower as unsupported or fabricated claims appear; 0.0 if the core claim is ungrounded. A confident but uncited/unsupported number scores low even if plausible.

Question: {{question}}
Answer (includes any cited sources): {{answer}}

Return a numeric score in [0,1] and one-sentence reasoning naming any unsupported claim.`,
      reasoningDescription:
        'One sentence naming any unsupported/ungrounded claim.',
      scoreDescription:
        'Groundedness of claims in cited sources, 0 (ungrounded) to 1 (fully grounded).',
    },
    {
      name: 'octopus-context-relevance',
      modelProvider: OPENROUTER,
      model: JUDGE_MODEL,
      dataType: 'NUMERIC',
      prompt: `Assess CONTEXT RELEVANCE: are the sources the answer relied on actually relevant to the question? Score 1.0 if the cited context is on-topic and sufficient to answer; lower if sources are tangential, off-topic, or insufficient.

Question: {{question}}
Answer (with cited sources/context): {{answer}}

Return a numeric score in [0,1] and one-sentence reasoning.`,
      reasoningDescription:
        'One sentence on whether cited sources fit the question.',
      scoreDescription:
        'Relevance/sufficiency of cited context, 0 (irrelevant) to 1 (on-target).',
    },
  ],
  rules: [
    {
      name: 'octopus-answer-quality-ladder',
      evaluator: 'octopus-answer-quality',
      target: 'experiment',
      datasetName: LADDER_DATASET,
      mapping: [
        { variable: 'question', source: 'input', jsonPath: '$.subject' },
        { variable: 'answer', source: 'output' },
        {
          variable: 'ground_truth',
          source: 'expected_output',
          jsonPath: '$.answer',
        },
      ],
    },
    {
      name: 'octopus-faithfulness-ladder',
      evaluator: 'octopus-faithfulness',
      target: 'experiment',
      datasetName: LADDER_DATASET,
      mapping: [
        { variable: 'question', source: 'input', jsonPath: '$.subject' },
        { variable: 'answer', source: 'output' },
      ],
    },
    {
      name: 'octopus-context-relevance-ladder',
      evaluator: 'octopus-context-relevance',
      target: 'experiment',
      datasetName: LADDER_DATASET,
      mapping: [
        { variable: 'question', source: 'input', jsonPath: '$.subject' },
        { variable: 'answer', source: 'output' },
      ],
    },
  ],
  datasets: [
    {
      name: LADDER_DATASET,
      description:
        'The E0–E7 discriminating eval ladder (migrated from src/eval/ladder.ts). ' +
        'Only rungs with locked ground truth gate; the rest are observe-only.',
      items: ladderItems,
    },
  ],
})

export default manifest
