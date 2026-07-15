/**
 * Baseline eval ladder types (docs: 10 Evaluation/Baseline Questions).
 * Fresh schema — not v1's `benchmark.jsonl` format.
 *
 * Design rule #3 (doc): a question is not gradeable until its answer +
 * authoritative source are locked. `groundTruth: null` encodes "not yet lockable"
 * and the scorer reports `gradeable: false` rather than guessing.
 */

export type Effort = 'trivial' | 'low' | 'medium' | 'high'
export type AnswerType = 'fact' | 'count' | 'open-ended' | 'honest-negative'
export type ScorerKind =
  | 'exact-match'
  | 'numeric-list'
  | 'honest-negative'
  | 'judge'

export interface GroundTruth {
  answer?: string // exact-match target
  traps?: string[] // wrong answers that must NOT be accepted
  count?: number // numeric-list target
  asOf?: string // recency pin (freshness-sensitive answers)
  source?: string // authoritative source
}

export interface EvalRung {
  id: string // E0..E7
  question: string
  effort: Effort
  answerType: AnswerType
  scorer: ScorerKind
  groundTruth: GroundTruth | null // null => not yet locked (doc rule #3)
  expected: string // expected BARE-baseline behaviour (the discriminating signal)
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

export interface ScoreResult {
  gradeable: boolean
  pass: boolean
  score: number // 0..1
  reason: string
}

export type EvalVerdict = 'PASS' | 'FAIL' | 'UNGRADEABLE' | 'ERROR'

/**
 * The outcome of running one eval rung through the live pipeline and scoring it.
 * Shared by the CLI benchmark and the dashboard "Run evals" button so both
 * render the same graded result.
 */
export interface EvalRunResult {
  id: string
  scorer: ScorerKind
  verdict: EvalVerdict
  reason: string
  outcome: string
  iterations: number
  searches: number
  fetches: number
  distinctSources: number
  summary: string
  expected: string
  ms: number
}
