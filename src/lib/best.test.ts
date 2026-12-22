import { describe, expect, it } from 'vitest'
import { aimFor, beats, bestsOf, justBeat, pastLifts } from './best'
import type { PlannedSet } from './program'
import { nextSet, type ExerciseLog, type SessionLog } from './session'

const work = (n: number, kg = 60, reps = 8): PlannedSet[] => Array.from({ length: n }, () => ({ reps, kg, kind: 'work' }))
const ex = (sets: [number, number][], o: Partial<ExerciseLog> = {}): ExerciseLog => ({ exId: 'bench-press', range: [6, 10], target: { kg: 60, reps: 8 }, plan: work(3), first: false, sets: sets.map(([kg, reps], k) => ({ kg, reps, at: k + 1 })), ...o })
const day = (date: string, e: ExerciseLog, o: Partial<SessionLog> = {}): SessionLog => ({ date, focus: 'Upper', deload: false, startedAt: 0, exercises: [e], ...o })
const easy = { easy: false, loaded: true }

describe('personal bests', () => {
  it('a heavier set or more reps with the same weight is a best, the first time ever is not', () => {
    expect(beats([], { kg: 60, reps: 8 })).toBeUndefined()
    const past = [{ kg: 60, reps: 8 }, { kg: 40, reps: 12 }]
    expect(beats(past, { kg: 62.5, reps: 5 })).toMatchObject({ kind: 'weight', was: { kg: 60, reps: 8 } })
    expect(beats(past, { kg: 60, reps: 9 })).toMatchObject({ kind: 'reps', was: { kg: 60, reps: 8 } })
    expect(beats(past, { kg: 60, reps: 8 })).toBeUndefined()
    expect(beats(past, { kg: 40, reps: 15 })).toBeUndefined() // a light set with many reps
    expect(beats([{ kg: 0, reps: 10 }], { kg: 0, reps: 11 })).toMatchObject({ kind: 'reps' }) // push-ups
  })
  it('fewer reps than they already did with more weight is not a best', () => {
    expect(beats([{ kg: 60, reps: 6 }, { kg: 65, reps: 9 }], { kg: 60, reps: 8 })).toBeUndefined()
  })
  it('cheers once, also when the next sets are just as good', () => {
    const old = day('2026-01-01', ex([[60, 8]]))
    const one = day('2026-01-03', ex([[60, 9]])), two = day('2026-01-03', ex([[60, 9], [60, 9]]))
    const all = { a: old }
    expect(justBeat(one, all)).toMatchObject({ exId: 'bench-press', kind: 'reps' })
    expect(justBeat(two, all)).toBeUndefined()
    expect(bestsOf(two, all)).toHaveLength(1)
    expect(justBeat(one, { b: one })).toBeUndefined() // the workout itself is not its own past
  })
  it('leaves out light steps before a test and sets nobody confirmed', () => {
    const old = { a: day('2026-01-01', ex([[60, 8]])) }
    expect(justBeat(day('2026-01-03', ex([[80, 5]], { plan: [{ reps: 5, kg: 80, kind: 'ramp' }] })), old)).toBeUndefined()
    const auto = ex([[80, 5]]); auto.sets[0].auto = true
    expect(justBeat(day('2026-01-03', auto), old)).toBeUndefined()
    expect(bestsOf(day('2026-01-03', auto), old)).toEqual([])
  })
  it('counts the bests they typed in themselves', () => {
    const s = day('2026-01-03', ex([[70, 3]]))
    expect(pastLifts('bench-press', s, {}, [{ id: 'x', date: '2025-12-01', exId: 'bench-press', kg: 90, reps: 1 }])).toEqual([{ kg: 90, reps: 1 }])
    expect(bestsOf(s, {}, [{ id: 'x', date: '2025-12-01', exId: 'bench-press', kg: 90, reps: 1 }])).toEqual([])
  })
})

describe('what to say before a set', () => {
  it('lets them pick the first weight themselves', () => {
    expect(aimFor(ex([], { first: true }), 60, [], easy)).toEqual({ kind: 'first', reps: 8 })
    expect(aimFor(ex([[60, 8]], { first: true }), 60, [], easy)).toBeUndefined()
    expect(aimFor(ex([]), 0, [], { easy: false, loaded: false })).toBeUndefined()
  })
  it('names what to beat, never above the rep range', () => {
    expect(aimFor(ex([]), 60, [{ kg: 60, reps: 8 }], easy)).toEqual({ kind: 'reps', was: { kg: 60, reps: 8 }, next: 9 })
    expect(aimFor(ex([[60, 9]]), 60, [{ kg: 60, reps: 8 }], easy)).toMatchObject({ next: 10 })
    expect(aimFor(ex([]), 60, [{ kg: 60, reps: 10 }], easy)).toEqual({ kind: 'top', reps: 10 })
    expect(aimFor(ex([]), 65, [{ kg: 60, reps: 10 }], easy)).toMatchObject({ kind: 'heavier' })
  })
  it('is quiet on easy days, lighter days, alone without a spotter and in tests', () => {
    const past = [{ kg: 60, reps: 8 }]
    expect(aimFor(ex([]), 60, past, { easy: true, loaded: true })).toBeUndefined()
    expect(aimFor(ex([], { lighter: true }), 60, past, easy)).toBeUndefined()
    expect(aimFor(ex([], { base: { kg: 65, reps: 8 } }), 60, past, easy)).toBeUndefined()
    expect(aimFor(ex([], { plan: [{ reps: 5, kg: 60, kind: 'ramp' }] }), 60, past, easy)).toBeUndefined()
  })
})

describe('their own weight stays for the next sets', () => {
  it('follows what they lifted, not our guess', () => {
    expect(nextSet(ex([]))).toEqual({ reps: 8, kg: 60 })
    expect(nextSet(ex([[50, 10]]))).toEqual({ reps: 8, kg: 50 })
  })
  it('but not into a back-off set, a test, or a set planned at another weight', () => {
    expect(nextSet(ex([[70, 5]], { plan: [{ reps: 5, kg: 65, kind: 'top' }, { reps: 8, kg: 55, kind: 'back' }] }))).toEqual({ reps: 8, kg: 55 })
    expect(nextSet(ex([[70, 5]], { plan: [...work(1), ...work(1, 65)] }))).toEqual({ reps: 8, kg: 65 })
  })
})
