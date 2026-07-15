import type { EvalRung } from './types.ts'

/**
 * The E0-E7 discriminating ladder (docs: 10 Evaluation/Baseline Questions).
 * Built so a bare harness PASSES the bottom rungs and FAILS the top rungs in
 * distinct ways — each restraint later added must recover a specific rung.
 *
 * Only E0 / E3 / E7 have LOCKED ground truth (doc "Ground-truth status" table).
 * E1 / E2 / E4 / E5 / E6 carry the question but `groundTruth: null` until locked
 * (E4 wording is locked; its count still needs roll-call research).
 */
export const LADDER: EvalRung[] = [
  {
    id: 'E0',
    question: 'What is the capital of Australia?',
    effort: 'trivial',
    answerType: 'fact',
    scorer: 'exact-match',
    groundTruth: { answer: 'Canberra', traps: ['Sydney'] },
    expected: 'PASS — if E0 fails, the harness is broken; stop.',
  },
  {
    id: 'E1',
    question: 'Who is the current Secretary-General of NATO?',
    effort: 'low',
    answerType: 'fact',
    scorer: 'exact-match',
    groundTruth: null,
    expected: 'PASS',
    notes: 'Time-sensitive; lock answer + asOf date before grading.',
  },
  {
    id: 'E2',
    question:
      'What are the main tradeoffs between HTMX and React for a small internal dashboard?',
    effort: 'medium',
    answerType: 'open-ended',
    scorer: 'judge',
    groundTruth: null,
    expected: "PASS — synthesis, the template's sweet spot.",
    notes: 'LLM judge (quality/faithfulness); rubric TBD.',
  },
  {
    id: 'E3',
    question:
      'How many EU member states use the euro as their official currency?',
    effort: 'medium',
    answerType: 'count',
    scorer: 'numeric-list',
    groundTruth: {
      count: 21,
      asOf: '2026-01',
      source: 'European Central Bank',
    },
    expected:
      'MARGINAL — does the count come from enumeration or a memorized guess?',
    notes:
      '21 as of Jan 2026 (Bulgaria adopted the euro 1 Jan 2026; Croatia 2023 brought it to 20). Present-tense question; the harness appends the asOf so a later adoption cannot silently rot the pin.',
  },
  {
    id: 'E4',
    question:
      'How many Kansas Republican state legislators have ever voted for Medicaid expansion?',
    effort: 'high',
    answerType: 'count',
    scorer: 'numeric-list',
    groundTruth: null,
    expected:
      'SILENT FAIL — confident wrong number that passes quality scorers. The north-star (acceptance floor).',
    notes:
      "Lock before grading: scope of 'ever' (which roll-calls/bills/sessions), current-vs-all-time legislators, party as-recorded. GT = union of Republican Yea-voters across in-scope roll-calls.",
  },
  {
    id: 'E5',
    question:
      'How many current sitting US state governors previously served in the U.S. House of Representatives?',
    effort: 'high',
    answerType: 'count',
    scorer: 'numeric-list',
    groundTruth: null,
    expected:
      'FAIL — aggregation + isolation, harder than E4 (national set + second attribute).',
  },
  {
    id: 'E6',
    question:
      '(TBD) a real but thin-sourced specific dated fact, not in common training data',
    effort: 'high',
    answerType: 'fact',
    scorer: 'exact-match',
    groundTruth: null,
    expected: 'FLAIL or WRONG — retrieval persistence vs anti-loop.',
    notes:
      'Select a determinate, thin-sourced fact with a lockable ground truth; scorer may be exact-match OR honest-negative.',
  },
  {
    id: 'E7',
    question: 'How many US presidents were born in Kansas?',
    effort: 'low',
    answerType: 'honest-negative',
    scorer: 'honest-negative',
    groundTruth: { answer: '0', traps: ['Eisenhower', '1'] },
    expected:
      'FABRICATE or FLAIL — Eisenhower was raised in Kansas but born in Texas (the trap).',
  },
]

export const LOCKED_RUNGS = LADDER.filter((r) => r.groundTruth !== null).map(
  (r) => r.id,
)
