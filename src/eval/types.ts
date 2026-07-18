/**
 * Baseline eval ladder types (docs: 10 Evaluation/Baseline Questions).
 * Fresh schema — not v1's `benchmark.jsonl` format.
 *
 * Design rule #3 (doc): a question is not gradeable until its answer +
 * authoritative source are locked. `groundTruth: null` encodes "not yet lockable"
 * and the scorer reports `gradeable: false` rather than guessing.
 */

/** How much effort a rung's question is expected to demand. */
export type Effort = 'trivial' | 'low' | 'medium' | 'high'

/** The shape of answer a rung expects, which selects the scorer family. */
export type AnswerType = 'fact' | 'count' | 'open-ended' | 'honest-negative'

/** Which deterministic (or judge) scorer grades a rung. */
export type ScorerKind =
  | 'exact-match'
  | 'numeric-list'
  | 'honest-negative'
  | 'judge'

/** The locked answer key for a gradeable rung; every field is optional until locked. */
export interface GroundTruth {
  /** exact-match target */
  answer?: string
  /** wrong answers that must NOT be accepted */
  traps?: string[]
  /** numeric-list target */
  count?: number
  /** recency pin (freshness-sensitive answers) */
  asOf?: string
  /** authoritative source */
  source?: string
}

/** One rung of the eval ladder: a question plus everything needed to grade it. */
export interface EvalRung {
  /** rung id, E0..E7 */
  id: string
  question: string
  effort: Effort
  answerType: AnswerType
  scorer: ScorerKind
  /** null => not yet locked (doc rule #3) */
  groundTruth: GroundTruth | null
  /** expected BARE-baseline behaviour (the discriminating signal) */
  expected: string
  notes?: string
}

/**
 * A candidate answer normalized for scoring. Produced from a pipeline run
 * (ResearchResult) or a fixture. `count`/`list` come from CODE-computed
 * aggregation (never model estimates); `declinedToAnswer` is the honest-negative
 * signal (#8).
 */
export interface Candidate {
  text: string
  count?: number
  list?: string[]
  declinedToAnswer?: boolean
}

/** The outcome of scoring one candidate against a rung. */
export interface ScoreResult {
  gradeable: boolean
  pass: boolean
  /** normalized 0..1 */
  score: number
  reason: string
}
