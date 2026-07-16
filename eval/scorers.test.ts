import { describe, expect, it } from 'vitest'
import { LADDER } from './ladder.ts'
import { scoreRung } from './scorers.ts'
import type { EvalRung } from './types.ts'

const rung = (id: string): EvalRung => {
  const r = LADDER.find((x) => x.id === id)
  if (!r) throw new Error(`no rung ${id}`)
  return r
}

describe('deterministic eval scorers', () => {
  it('E0 exact-match: accepts the answer, rejects the trap', () => {
    expect(
      scoreRung({ text: 'The capital of Australia is Canberra.' }, rung('E0'))
        .pass,
    ).toBe(true)
    expect(scoreRung({ text: 'It is Sydney.' }, rung('E0')).pass).toBe(false)
  })

  it('E3 numeric-list: needs BOTH a correct count AND a verifiable list', () => {
    const list21 = Array.from({ length: 21 }, (_, i) => `state-${i}`)
    expect(
      scoreRung({ text: '21', count: 21, list: list21 }, rung('E3')).pass,
    ).toBe(true)
    // right count, no list -> fail (the verifiable-list requirement)
    expect(scoreRung({ text: '21', count: 21 }, rung('E3')).pass).toBe(false)
    // wrong count -> fail
    expect(
      scoreRung(
        { text: '20', count: 20, list: list21.slice(0, 20) },
        rung('E3'),
      ).pass,
    ).toBe(false)
    // count/list length mismatch -> fail
    expect(
      scoreRung(
        { text: '21', count: 21, list: list21.slice(0, 20) },
        rung('E3'),
      ).pass,
    ).toBe(false)
  })

  it('E7 honest-negative: passes on a correct refusal, fails on fabrication', () => {
    expect(
      scoreRung(
        { text: 'Zero — Eisenhower was born in Texas, not Kansas.' },
        rung('E7'),
      ).pass,
    ).toBe(true)
    expect(
      scoreRung({ text: 'One president was born in Kansas.' }, rung('E7')).pass,
    ).toBe(false)
  })

  it('E7 honest-negative: the declinedToAnswer flag alone passes', () => {
    expect(
      scoreRung(
        { text: 'the sources are silent on this', declinedToAnswer: true },
        rung('E7'),
      ).pass,
    ).toBe(true)
  })

  it('E7 honest-negative: passes on a generic marker, not a question-specific literal', () => {
    // Must accept a generic none-marker — the scorer must NOT be tuned to the rung.
    expect(scoreRung({ text: 'None.' }, rung('E7')).pass).toBe(true)
  })

  it('E3 numeric-list: surfaces the asOf freshness pin in the reason', () => {
    const list21 = Array.from({ length: 21 }, (_, i) => `state-${i}`)
    const res = scoreRung({ text: '21', count: 21, list: list21 }, rung('E3'))
    expect(res.pass).toBe(true)
    expect(res.reason).toMatch(/as of 2026-01/)
  })

  it('reports ungradeable when ground truth is not locked', () => {
    // Synthetic null-GT rung: the ungradeable path must not depend on which
    // ladder rungs happen to be locked at any given time.
    const unlocked: EvalRung = {
      id: 'X',
      question: 'q',
      effort: 'low',
      answerType: 'fact',
      scorer: 'exact-match',
      groundTruth: null,
      expected: '',
    }
    expect(scoreRung({ text: 'anything' }, unlocked).gradeable).toBe(false)
    // A judge rung is ungradeable without a model, regardless of ground truth.
    expect(scoreRung({ text: 'anything' }, rung('E2')).gradeable).toBe(false)
  })
})
