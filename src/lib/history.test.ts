import { describe, expect, it } from 'vitest'
import { addExercise, changeDate, changeExercise, clearExercise, editSession, entries, finishLate, saveLog, weekCount, type Book } from './history'
import { fixWorkout } from './fix'
import { workoutDates } from './milestones'
import { liftHistory } from './records'
import { sanitizeState } from './sanitize'
import type { ExerciseLog, SessionLog } from './session'
import type { ActivityLog } from './week'

// Monday December 14 to Sunday December 20, 2026
const ex = (exId: string, kg: number, n = 3, more: Partial<ExerciseLog> = {}): ExerciseLog => ({ exId, range: [6, 10], target: { kg, reps: 8 }, plan: Array.from({ length: n }, () => ({ reps: 8, kg, kind: 'work' as const })), first: false, sets: Array.from({ length: n }, () => ({ reps: 8, kg, at: 1000 })), ...more })
const day = (date: string, x: Partial<SessionLog> = {}): SessionLog => ({ date, focus: 'Full body', deload: false, startedAt: 1, finishedAt: 2, exercises: [ex('bench-press', 60)], ...x })
const lift = (id: string, date: string, x: Partial<ActivityLog> = {}): ActivityLog => ({ id, date, activity: 'Lifting', feel: 'okay', adjust: false, lift: { what: 'Upper', groups: ['push'], exercises: [{ exId: 'bench-press', sets: [{ reps: 8, kg: 50 }] }] }, ...x })
const book = (list: SessionLog[], x: Partial<Book> = {}): Book => ({ sessions: Object.fromEntries(list.map((s) => [s.no ? `${s.date}#${s.no}` : s.date, s])), logs: [], progress: {}, maxes: {}, moves: {}, ...x })
const W = '2026-12-14'

describe('what counts this week', () => {
  it('counts planned, extra and logged workouts, and a stand-in only once', () => {
    const b = book([day('2026-12-14'), day('2026-12-14', { no: 2 }), day('2026-12-13'), day('2026-12-15', { finishedAt: undefined })])
    expect(weekCount(b, W)).toBe(2)
    expect(weekCount({ ...b, logs: [lift('a', '2026-12-16')] }, W)).toBe(3)
    const standIn = lift('b', '2026-12-14'); standIn.lift!.counts = true
    expect(weekCount({ ...b, logs: [standIn] }, W)).toBe(2)
    expect(weekCount({ ...b, logs: [lift('c', '2026-12-16', { lift: undefined, activity: 'Soccer' })] }, W)).toBe(2)
    expect(weekCount({ ...b, logs: [lift('d', '2026-12-16', { lift: undefined, activity: 'Running', workout: true })] }, W)).toBe(3)
  })
  it('a late or changed log goes in the badges too, and survives saving', () => {
    const run = lift('d', '2026-12-16', { lift: undefined, activity: 'Running', workout: true })
    expect(workoutDates({ sessions: {}, logs: [run] })).toEqual(['2026-12-16'])
    expect((sanitizeState({ profile: {}, logs: [run] }).logs as ActivityLog[])[0].workout).toBe(true)
  })
  it('shows a workout nobody finished, and it can still be counted', () => {
    const b = book([day('2026-12-15', { finishedAt: undefined })])
    expect(entries(b)[0].counts).toBe(false)
    const out = editSession(b, '2026-12-15', finishLate)
    expect(weekCount({ ...b, ...out }, W)).toBe(1)
    expect(out.sessions!['2026-12-15'].finishedAt).toBe(61_000)
  })
})

describe('putting a mistake right', () => {
  it('moves a workout to the day it was done, with its place in the plan', () => {
    const b = book([day('2026-12-15')], { maxes: { 'bench-press': { kg: 75, at: '2026-12-15' } } })
    const out = changeDate(b, '2026-12-15', '2026-12-16')
    expect(Object.keys(out.sessions!)).toEqual(['2026-12-16'])
    expect(out.sessions!['2026-12-16'].date).toBe('2026-12-16')
    expect(out.moves).toEqual({ '2026-12-15': '2026-12-16' })
    // and back again
    expect(changeDate({ ...b, ...out }, '2026-12-16', '2026-12-15').moves).toEqual({})
  })
  it('never writes over another workout on that day', () => {
    const b = book([day('2026-12-15'), day('2026-12-16', { focus: 'Upper' })]), out = changeDate(b, '2026-12-15', '2026-12-16')
    expect(out.key).toBe('2026-12-16#2')
    expect(out.sessions!['2026-12-16'].focus).toBe('Upper')
    expect(out.sessions!['2026-12-16#2'].no).toBe(2)
    expect(weekCount({ ...b, ...out }, W)).toBe(2)
  })
  it('follows with the target only when the newest workout changed', () => {
    const b = book([day('2026-12-14'), day('2026-12-16', { exercises: [ex('bench-press', 65)] })], { progress: { 'bench-press': { kg: 65, reps: 8 } } })
    const ctx = { loadable: [], level: 'beginner' as const }, to = (key: string, kg: number) => editSession(b, key, (s) => fixWorkout(s, 0, { set: 0, kg }, ctx, 5)).progress!['bench-press'].kg
    expect(to('2026-12-14', 40)).toBe(65)
    expect(to('2026-12-16', 55)).toBe(55)
    expect(editSession(b, '2026-12-16', () => undefined).progress!['bench-press'].kg).toBe(60)
  })
  it('takes a wrong max back when its sets go', () => {
    const e = ex('bench-press', 200, 3, { max: { was: 80, now: 250 } }), b = book([day('2026-12-14', { exercises: [e] })], { maxes: { 'bench-press': { kg: 250, at: '2026-12-14' } } })
    expect(editSession(b, '2026-12-14', (s) => clearExercise(s, 0)).maxes!['bench-press'].kg).toBe(80)
    expect(editSession(b, '2026-12-14', (s) => changeExercise(s, 0, 'incline-bench-press')).maxes!['bench-press'].kg).toBe(80)
  })
  it('changes and adds an exercise, and the records follow', () => {
    const s = changeExercise(day('2026-12-14'), 0, 'db-bench-press'), t = addExercise(s, 'lat-pulldown', { kg: 40, reps: 10 }, 9)
    expect(s.exercises[0]).toMatchObject({ exId: 'db-bench-press', swappedFrom: 'bench-press' })
    expect(t.exercises[1].sets).toEqual(Array.from({ length: 3 }, () => ({ kg: 40, reps: 10, at: 9 })))
    expect(addExercise(t, 'lat-pulldown', undefined, 9)).toBe(t)
    expect(Object.keys(liftHistory({ a: t }))).toEqual(['db-bench-press', 'lat-pulldown'])
    expect(liftHistory({ a: t })['bench-press']).toBeUndefined()
  })
  it('changes and deletes a logged lift', () => {
    const b = book([], { logs: [lift('a', '2026-12-16')], progress: { 'bench-press': { kg: 50, reps: 8 } } }), { id: _, ...x } = lift('a', '2026-12-14')
    x.lift!.exercises![0].sets[0].kg = 55
    const out = saveLog(b, 'a', x)
    expect(out.logs).toEqual([{ ...x, id: 'a' }])
    expect(out.progress!['bench-press'].kg).toBe(55)
    expect(saveLog(b, 'a', undefined).logs).toEqual([])
  })
})

it('a workout where every set was skipped does not count, and a day with only cardio does', () => {
  const day = (exercises: unknown[]) => ({ sessions: { '2026-12-21': { date: '2026-12-21', focus: 'Push', deload: false, startedAt: 1, finishedAt: 2, exercises } }, logs: [] }) as never
  expect(weekCount(day([{ exId: 'bench-press', range: [6, 10], target: { kg: 60, reps: 8 }, plan: [{ reps: 8, kg: 60 }], first: true, sets: [] }]), '2026-12-21')).toBe(0)
  expect(weekCount(day([]), '2026-12-21')).toBe(1)
})
