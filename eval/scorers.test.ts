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
    const list20 = Array.from({ length: 20 }, (_, i) => `state-${i}`)
    expect(
      scoreRung({ text: '20', count: 20, list: list20 }, rung('E3')).pass,
    ).toBe(true)
    // right count, no list -> fail (the verifiable-list requirement)
    expect(scoreRung({ text: '20', count: 20 }, rung('E3')).pass).toBe(false)
    // wrong count -> fail
    expect(
      scoreRung(
        { text: '19', count: 19, list: list20.slice(0, 19) },
        rung('E3'),
      ).pass,
    ).toBe(false)
    // count/list length mismatch -> fail
    expect(
      scoreRung(
        { text: '20', count: 20, list: list20.slice(0, 19) },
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

  it('reports ungradeable when ground truth is not locked', () => {
    expect(scoreRung({ text: 'anything' }, rung('E5')).gradeable).toBe(false) // count TBD
    expect(scoreRung({ text: 'anything' }, rung('E2')).gradeable).toBe(false) // judge, needs model
  })
})
