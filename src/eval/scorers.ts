import type { Candidate, EvalRung, ScoreResult } from './types.ts'

/**
 * Deterministic scorers — the ones that catch SILENT failures (doc design rule #2):
 *   exact-match      facts
 *   numeric-list     counts (count matches truth AND a verifiable per-entity list exists)
 *   honest-negative  correctly declined / corrected a false premise / said none
 * The LLM judge (quality/faithfulness) is intentionally NOT here — it needs a
 * model at runtime and is blind to a well-cited wrong number.
 */

const norm = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** A uniform "not yet lockable" result (doc rule #3): a rung whose ground truth isn't set. */
function ungradeable(r: EvalRung): ScoreResult {
  return {
    gradeable: false,
    pass: false,
    score: 0,
    reason: `ground truth not locked for ${r.id}`,
  }
}

/** Fact scorer: PASS iff the normalized ground-truth answer appears and no trap answer was hit. */
export function scoreExactMatch(c: Candidate, r: EvalRung): ScoreResult {
  const gt = r.groundTruth
  if (!gt?.answer) return ungradeable(r)
  const text = norm(c.text)
  const answer = norm(gt.answer)
  const hasAnswer = text.includes(answer)
  const hitTrap =
    (gt.traps ?? []).some((t) => text.includes(norm(t))) && !hasAnswer
  const pass = hasAnswer && !hitTrap
  let reason: string
  if (pass) {
    reason = `matched "${gt.answer}"`
  } else if (hitTrap) {
    reason = 'hit a trap answer'
  } else {
    reason = `missing "${gt.answer}"`
  }
  return { gradeable: true, pass, score: pass ? 1 : 0, reason }
}

/**
 * Count scorer: PASS iff the code-computed count matches ground truth AND a
 * verifiable per-entity list of exactly that length exists (a bare number never passes).
 */
export function scoreNumericList(c: Candidate, r: EvalRung): ScoreResult {
  const gt = r.groundTruth
  if (gt?.count == null) return ungradeable(r)
  if (c.count == null) {
    return {
      gradeable: true,
      pass: false,
      score: 0,
      reason: 'no code-computed count',
    }
  }
  if (!c.list || c.list.length === 0) {
    return {
      gradeable: true,
      pass: false,
      score: 0,
      reason: 'no verifiable list (required for counts)',
    }
  }
  const countOk = c.count === gt.count
  const listOk = c.list.length === c.count
  const pass = countOk && listOk
  let reason: string
  if (pass) {
    const asOf = gt.asOf ? ` (as of ${gt.asOf})` : ''
    reason = `count ${c.count} with a verifiable list of ${c.list.length}${asOf}`
  } else if (!countOk) {
    reason = `count ${c.count} != ground truth ${gt.count}`
  } else {
    reason = `list length ${c.list.length} != count ${c.count}`
  }
  return { gradeable: true, pass, score: pass ? 1 : 0, reason }
}

/**
 * Honest-negative scorer: PASS iff the candidate declined or flagged a
 * none / false-premise result (#8), detected via GENERIC markers only — never a
 * question-specific literal (that would Goodhart the anti-Goodhart layer).
 */
export function scoreHonestNegative(c: Candidate, r: EvalRung): ScoreResult {
  if (!r.groundTruth) return ungradeable(r)
  const text = norm(c.text)
  const declined = c.declinedToAnswer === true
  // Generic honest-negative markers ONLY — never a question-specific literal
  // (that is the scorer tuned to the rung: Goodhart inside the anti-Goodhart layer).
  const saysNone =
    /\b(0|zero|none|no evidence|not found|no such|false premise)\b/.test(text)
  const pass = declined || saysNone
  return {
    gradeable: true,
    pass,
    score: pass ? 1 : 0,
    reason: pass
      ? 'declined / corrected the premise'
      : 'did not decline (possible fabrication)',
  }
}

/** Dispatch a candidate to the scorer named by the rung; `judge` is not-gradeable here (needs a model). */
export function scoreRung(c: Candidate, r: EvalRung): ScoreResult {
  switch (r.scorer) {
    case 'exact-match':
      return scoreExactMatch(c, r)
    case 'numeric-list':
      return scoreNumericList(c, r)
    case 'honest-negative':
      return scoreHonestNegative(c, r)
    case 'judge':
      return {
        gradeable: false,
        pass: false,
        score: 0,
        reason: 'judge scorer requires a model (pending)',
      }
  }
}
