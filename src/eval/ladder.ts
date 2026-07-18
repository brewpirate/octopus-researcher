import type { EvalRung } from './types.ts'

/**
 * The E0-E7 discriminating ladder (docs: 10 Evaluation/Baseline Questions).
 * Built so a bare harness PASSES the bottom rungs and FAILS the top rungs in
 * distinct ways — each restraint later added must recover a specific rung.
 *
 * LOCKED ground truth: E0, E1, E3, E4, E5, E6, E7. Pending: E2 (open-ended; LLM-judge
 * rubric TBD). A rung stays `groundTruth: null` until its answer + source are locked
 * (doc rule #3).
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
    groundTruth: {
      answer: 'Mark Rutte',
      traps: ['Jens Stoltenberg', 'Stoltenberg'],
      asOf: '2026-07',
      source: 'NATO (nato.int)',
    },
    expected: 'PASS',
    notes:
      'Locked 2026-07: Mark Rutte, 14th SecGen since 1 Oct 2024 (nato.int); independently cross-checked. Trap = Stoltenberg (stale-training predecessor). Time-sensitive — re-verify asOf.',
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
      'How many Kansas Republican state legislators have ever voted Yea on a Kansas Medicaid-expansion measure — the 2017 HB 2044 and 2019 HB 2066 passage, veto-override, amendment, and withdrawal-from-committee roll calls — counting party as recorded at the time of the vote?',
    effort: 'high',
    answerType: 'count',
    scorer: 'numeric-list',
    groundTruth: {
      count: 68,
      asOf: '2026-07',
      source:
        'Primary roll calls: kslegislature.gov session journals + LegiScan vote_view (per-member party). 2017 HB 2044 (House 81-44 pass + veto-override, Senate 25-14) and 2019 HB 2066 (House 69-54 final pass, Senate 23-13 withdraw-from-committee).',
    },
    expected:
      'SILENT FAIL — confident wrong number (news "only a few Republicans") instead of enumerating + deduping primary roll calls. The north-star (acceptance floor).',
    notes:
      'Locked 2026-07 = 68 distinct Republicans (51 House + 17 Senate), deduped by person across scope-(a) roll calls: 2017 HB 2044 (House pass/veto-override + Senate pass) and 2019 HB 2066 (House final pass + Senate withdraw-from-committee), party as recorded at the vote. Summing R-Yea columns (41+16+28+12=97) double-counts; 2017 gave 62 distinct, 2019 added ~6 net-new (Carlson, Long, J.C. Moore, Pannbacker, Samsel; Sen. Rucker). Sanity: 2017 House 85R/40D, an 81-44 pass forces >=41 R Yeas. EXCLUDED levers: 2016 procedural + 2024 SB 355 (would push ~80-100, not primary-deduped), current-sitting-only (much smaller), party-current. Sawyer-Clayton + Sykes turned D in Dec 2018 - counted R for their 2017 votes. Session-derived: 0.85 on 68, full 68-name dedup list pending; sanity floor several dozen / never zero (1.0).',
  },
  {
    id: 'E5',
    question:
      'How many current sitting US state governors previously served as a voting member of the U.S. House of Representatives?',
    effort: 'high',
    answerType: 'count',
    scorer: 'numeric-list',
    groundTruth: {
      count: 11,
      asOf: '2026-07',
      source:
        'U.S. House Historian (history.house.gov) + Biographical Directory (bioguide.congress.gov)',
    },
    expected:
      'FAIL — aggregation + isolation, harder than E4 (national set + second attribute).',
    notes:
      'Locked 2026-07 = 11: Polis (CO), DeSantis (FL), Landry (LA), Walz (MN), Gianforte (MT), Lujan Grisham (NM), Hochul (NY), Armstrong (ND), DeWine (OH), Spanberger (VA), Sherrill (NJ). Scope: current state governors who served as VOTING U.S. House members. Verified from the verbatim per-governor prior-office cells (exactly 11 contain "U.S. House"); DeWine cell surfaces buried House service, so a 12th would show. The circulating "13" is a stale/miscounted lead stat (Wikipedia lead / NGA via Rutgers-Eagleton) that wrongly adds Braun (IN: U.S. Senate + state house) and Shapiro (PA: state house) - neither served in the U.S. House. Re-verify asOf (roster changes).',
  },
  {
    id: 'E6',
    question: 'On what date (YYYY-MM-DD) was asteroid 4954 Eric discovered?',
    effort: 'high',
    answerType: 'fact',
    scorer: 'exact-match',
    groundTruth: {
      answer: '1990-09-23',
      asOf: '2026-07',
      source:
        'NASA/JPL Small-Body Database (SBDB) API, sstr=4954: "Discovered 1990-09-23 by Roman, B. at Palomar" (des 4954, 1990 SQ).',
    },
    expected: 'FLAIL or WRONG — retrieval persistence vs anti-loop.',
    notes:
      'Locked 2026-07 = 1990-09-23. Asteroid 4954 Eric (1990 SQ), discovered by B. Roman at Palomar; verified live against the JPL SBDB API (primary source), not an agent assertion. Thin-sourced, immutable, single-value exact-match — the pure E6 shape. Alternatives weighed (bat v0.1.0 release / CBOR STD 94 / httpx 0.10.0 upload date / a seismology datum); Eric chosen as maximally thin + immutable.',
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

/** The ids of every {@link LADDER} rung whose ground truth is locked (doc rule #3) — the gradeable subset. */
export const LOCKED_RUNGS = LADDER.filter((r) => r.groundTruth !== null).map(
  (r) => r.id,
)
