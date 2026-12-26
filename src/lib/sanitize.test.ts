import { describe, expect, it } from 'vitest'
import { sanitizeState } from './sanitize'

describe('sanitizeState', () => {
  it('turns non-objects into an empty state', () => {
    for (const v of [null, undefined, 'x', 5, [], true]) expect(sanitizeState(v)).toEqual({})
  })
  it('keeps valid answers untouched', () => {
    const profile = { name: 'Sam', sex: 'male', age: 30, heightCm: 175, weightKg: 85, goal: 'cut', level: 'new', equipment: ['dumbbells'], platesKg: [5, 10], injuries: [] }
    expect(sanitizeState({ profile }).profile).toEqual(profile)
  })
  it('drops only the bad profile fields', () => {
    const p = sanitizeState({ profile: { sex: 'male', age: 'x', weightKg: null, heightCm: -5, goal: 'banana', level: 'god', equipment: 'barbell', platesKg: 'a', injuries: null, name: 7 } }).profile as Record<string, unknown>
    expect(p).toEqual({ sex: 'male' })
  })
  it('keeps good list items and drops bad ones', () => {
    const p = sanitizeState({ profile: { equipment: ['barbell', 5, null], dumbbellsKg: [8, 'x', NaN, -1, 12] } }).profile as Record<string, unknown>
    expect(p.equipment).toEqual(['barbell'])
    expect(p.dumbbellsKg).toEqual([8, 12])
  })
  it('keeps how hard a logged workout was, and reads anything odd as Okay', () => {
    const feels = ['fresh', 'okay', 'hard', 'spent', 'huge'].map((feel, i) => ({ id: `${i}`, date: '2026-01-05', activity: 'run', feel }))
    expect((sanitizeState({ logs: feels }).logs as { feel: string }[]).map((l) => l.feel)).toEqual(['fresh', 'okay', 'hard', 'spent', 'okay'])
  })
  it('drops garbage logs, weeks, sessions and a bad start date', () => {
    const s = sanitizeState({
      logs: [null, { date: 5 }, {}, { id: 'a', date: '2026-01-05', activity: 'run', feel: 'okay' }],
      weeks: { '2026-01-05': { sportsDays: [], kcalAdjust: 'x' }, '2026-01-12': { sportsDays: [1], kcalAdjust: 0, acceptedAt: 1 } },
      sessions: { a: { exercises: 'no' }, b: { date: '2026-01-05', exercises: [null] }, c: { date: '2026-01-06', exercises: [{ exId: 'push-up', sets: [], plan: [] }] } },
      programStart: 'not-a-date', units: 'furlongs', step: -3,
    })
    expect(s.logs).toHaveLength(1)
    expect(Object.keys(s.weeks as object)).toEqual(['2026-01-12'])
    expect(Object.keys(s.sessions as object)).toEqual(['c'])
    expect('programStart' in s).toBe(false)
    expect('units' in s).toBe(false)
    expect(s.step).toBe(0)
  })
})
