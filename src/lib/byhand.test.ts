import { describe, expect, it } from 'vitest'
import { endedKey, tickWorkout, workoutState } from './byhand'
import { weekCount, type Book } from './history'
import { sanitizeState } from './sanitize'
import type { SessionLog } from './session'
import type { DayPlan } from './week'

// Wednesday December 16, 2026
const date = '2026-12-16', day = { date, name: 'Wednesday', focus: 'Upper' } as DayPlan
const empty: Book = { sessions: {}, logs: [], progress: {}, maxes: {}, moves: {} }
const session = (sets: number, x: Partial<SessionLog> = {}): SessionLog => ({
  date, focus: 'Upper', deload: false, startedAt: 1, started: true, ...x,
  exercises: [{ exId: 'bench-press', range: [6, 10], target: { kg: 60, reps: 8 }, plan: [{ reps: 8, kg: 60, kind: 'work' }], first: false, sets: Array.from({ length: sets }, () => ({ reps: 8, kg: 60, at: 1 })) }],
})
/** The planned day the way the week sees it after a log that counts. */
const seen = (b: Book): DayPlan => ({ ...day, doneBy: b.logs.find((l) => l.lift?.counts)?.lift?.what })

describe('checking off a workout by hand', () => {
  it('without a session it is a log that counts once, and a second tap takes it off', () => {
    const b = { ...empty, ...tickWorkout(empty, day, {}, 9).book }
    expect(weekCount(b, '2026-12-14')).toBe(1)
    expect(workoutState(b, seen(b), {})).toEqual({ done: true, undo: true })
    expect((sanitizeState({ profile: {}, logs: b.logs }).logs as unknown[]).length).toBe(1)
    expect({ ...b, ...tickWorkout(b, seen(b), {}, 9).book }.logs).toEqual([])
  })
  it('a workout with sets that was never ended is ended, keeps its sets, and opens again', () => {
    const b = { ...empty, sessions: { [date]: session(2) } }, r = tickWorkout(b, day, {}, 9), after = { ...b, ...r.book }
    expect(after.sessions[date].finishedAt).toBe(9)
    expect(after.sessions[date].exercises[0].sets).toHaveLength(2)
    expect(after.logs).toEqual([])
    expect(weekCount(after, '2026-12-14')).toBe(1)
    const back = tickWorkout(after, day, r.asked, 10)
    expect(back.book.sessions![date].finishedAt).toBeUndefined()
    expect(back.asked[endedKey(date)]).toBeUndefined()
  })
  it('a workout that only sits there as a draft or has no sets becomes a log, and the draft stays', () => {
    for (const s of [session(0), session(0, { started: false })]) {
      const b = { ...empty, sessions: { [date]: s } }, r = tickWorkout(b, day, {}, 9)
      expect(r.book.sessions).toBeUndefined()
      expect(weekCount({ ...b, ...r.book }, '2026-12-14')).toBe(1)
    }
  })
  it('never undoes a workout they really finished or logged themselves', () => {
    const b = { ...empty, sessions: { [date]: session(3, { finishedAt: 5 }) } }
    expect(workoutState(b, day, {})).toEqual({ done: true, undo: false })
    expect(tickWorkout(b, day, {}, 9).book).toEqual({})
    expect(tickWorkout(empty, { ...day, doneBy: 'Upper' }, {}, 9).book).toEqual({})
  })
})
