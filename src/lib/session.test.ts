import { describe, expect, it } from 'vitest'
import { finishSession, logSet, rateExercise, restSeconds, startSession, swapExercise, undoSet, isExerciseDone, type SessionLog } from './session'
import { generateSession, alternatives, plan, type GenProfile } from './program'
import { getExercise } from '../data/exercises'
import { loadableFor, isLoadable, type Loadout } from './loading'

const loadout: Loadout = { units: 'metric', platesKg: [1.25, 2.5, 5, 10, 20], dumbbellsKg: [4, 6, 8, 10, 12, 16, 20] }
const p: GenProfile = { sex: 'male', weightKg: 70, level: 'beginner', equipment: ['barbell', 'dumbbells', 'machines'], injuries: [], sessionMins: 60, focus: 'both' }
const fresh = (): SessionLog => startSession('2026-12-21', 'Upper', generateSession(p, { focus: 'Upper', loadout }), false, 1000)

describe('a session is saved set by set', () => {
  it('logging a set adds it and starts the rest timer', () => {
    const s = logSet(fresh(), 0, { reps: 6, kg: 40 }, 5000)
    expect(s.exercises[0].sets).toEqual([{ reps: 6, kg: 40, at: 5000 }])
    expect(s.restEndsAt).toBe(5000 + restSeconds(s.exercises[0].exId) * 1000)
  })
  it('big lifts get a longer rest than small ones', () => {
    expect(restSeconds('bench-press')).toBeGreaterThan(restSeconds('db-curl'))
  })
  it('after the last planned set there is no more rest', () => {
    let s = fresh()
    const n = s.exercises[0].plan.length
    for (let i = 0; i < n; i++) s = logSet(s, 0, { reps: 6, kg: 40 }, 1000 + i)
    expect(isExerciseDone(s.exercises[0])).toBe(true)
    expect(s.restEndsAt).toBeUndefined()
  })
  it('survives closing and reopening the tab (JSON round trip loses nothing)', () => {
    let s = fresh()
    s = logSet(s, 0, { reps: 6, kg: 40 }, 2000)
    s = logSet(s, 0, { reps: 5, kg: 40 }, 3000)
    s = logSet(s, 1, { reps: 8, kg: 30 }, 4000)
    const reopened = JSON.parse(JSON.stringify({ sessions: { [s.date]: s } })).sessions[s.date] as SessionLog
    expect(reopened).toEqual(s)
    expect(reopened.exercises[0].sets).toHaveLength(2)
    expect(reopened.exercises[1].sets[0]).toMatchObject({ reps: 8, kg: 30 })
  })
  it('does not change the original (state stays immutable)', () => {
    const s = fresh()
    logSet(s, 0, { reps: 6, kg: 40 }, 1)
    expect(s.exercises[0].sets).toHaveLength(0)
  })
  it('ignores impossible sets', () => {
    const s = fresh()
    expect(logSet(s, 0, { reps: 0, kg: 40 }, 1)).toBe(s)
    expect(logSet(s, 99, { reps: 5, kg: 40 }, 1)).toBe(s)
  })
  it('undo removes the last set', () => {
    let s = logSet(fresh(), 0, { reps: 6, kg: 40 }, 1)
    s = undoSet(s, 0)
    expect(s.exercises[0].sets).toHaveLength(0)
  })
  it('finishing stamps the time', () => expect(finishSession(fresh(), 9999).finishedAt).toBe(9999))
})

describe('rating', () => {
  const ctx = (ex: string) => ({ loadable: loadableFor(getExercise(ex).equipment, loadout), level: 'beginner' as const })
  function topOfRange(): SessionLog {
    let s = startSession('2026-12-21', 'Upper', [plan(getExercise('bench-press'), p, { focus: 'Upper', loadout, progress: { 'bench-press': { kg: 60, reps: 9 } } })], false, 0)
    for (let i = 0; i < s.exercises[0].plan.length; i++) s = logSet(s, 0, { reps: 10, kg: 60 }, i)
    return s
  }
  it('Easy at the top of the range earns the next weight, offered next time', () => {
    const { session, result } = rateExercise(topOfRange(), 0, 'easy', ctx('bench-press'))
    expect(result.target.offer?.kg).toBe(62.5)
    expect(session.exercises[0].next).toEqual({ kg: 60, reps: 10, offer: { kg: 62.5, reps: 6 } })
    expect(session.exercises[0].rating).toBe('easy')
    expect(isLoadable(ctx('bench-press').loadable, result.target.offer!.kg)).toBe(true)
  })
  it('Hard keeps the weight', () => expect(rateExercise(topOfRange(), 0, 'hard', ctx('bench-press')).result.target.kg).toBe(60))
  it('re-rating gives the same answer as rating once (no double jumps)', () => {
    const once = rateExercise(topOfRange(), 0, 'easy', ctx('bench-press'))
    const twice = rateExercise(once.session, 0, 'easy', ctx('bench-press'))
    expect(twice.result.target).toEqual(once.result.target)
  })
  it('changing a logged set clears the old rating', () => {
    const rated = rateExercise(topOfRange(), 0, 'easy', ctx('bench-press')).session
    expect(undoSet(rated, 0).exercises[0].rating).toBeUndefined()
  })
})

describe('swap', () => {
  it('swaps before any set is logged, and remembers what it replaced', () => {
    const s = fresh()
    const first = s.exercises[0].exId
    const alt = alternatives(first, p)[0]
    const swapped = swapExercise(s, 0, plan(alt, p, { focus: 'Upper', loadout }))
    expect(swapped.exercises[0].exId).toBe(alt.id)
    expect(swapped.exercises[0].swappedFrom).toBe(first)
    expect(swapped.exercises[0].sets).toHaveLength(0)
  })
  it('swapping again keeps the original name', () => {
    const s = fresh()
    const first = s.exercises[0].exId
    const [a, b] = alternatives(first, p)
    const once = swapExercise(s, 0, plan(a, p, { focus: 'Upper', loadout }))
    const twice = swapExercise(once, 0, plan(b, p, { focus: 'Upper', loadout }))
    expect(twice.exercises[0].swappedFrom).toBe(first)
  })
  it('can not swap once a set is logged', () => {
    const s = logSet(fresh(), 0, { reps: 6, kg: 40 }, 1)
    const alt = alternatives(s.exercises[0].exId, p)[0]
    expect(swapExercise(s, 0, plan(alt, p, { focus: 'Upper', loadout }))).toBe(s)
  })
})

import { sessionStats } from './session'
describe('sessionStats', () => {
  it('adds up sets, volume and minutes', () => {
    const s = { date: '2025-01-06', focus: 'Upper', deload: false, startedAt: 0, finishedAt: 30 * 60000, exercises: [
      { exId: 'a', range: [8, 12], target: { kg: 20, reps: 8 }, plan: [{ kg: 20, reps: 8 }], first: false, sets: [{ reps: 10, kg: 20, at: 1 }, { reps: 8, kg: 20, at: 2 }], next: { kg: 20, reps: 12, offer: { kg: 22.5, reps: 8 } } },
    ] } as never
    const r = sessionStats(s)
    expect(r).toEqual({ sets: 2, volumeKg: 360, minutes: 30, raised: 1 })
  })
})
