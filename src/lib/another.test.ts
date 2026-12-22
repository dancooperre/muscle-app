import { describe, expect, it } from 'vitest'
import { getExercise } from '../data/exercises'
import { another, dayCap, doubleCap, extrasOn, habitDay, isDouble, sessionKey, tiredNote, type AnotherCtx } from './another'
import { tabOf } from './picker'
import { cleanPlanner } from './planner'
import { sanitizeState } from './sanitize'
import { startSession, type SessionLog } from './session'
import { weekArgs } from './weekargs'

const gp = { sex: 'male', weightKg: 80, level: 'intermediate', equipment: ['barbell', 'dumbbells', 'machines', 'cables', 'pullup'], injuries: [], sessionMins: 30 } as AnotherCtx['gp']
const ctx = (o: Partial<AnotherCtx> = {}): AnotherCtx => ({ gp, loadout: { units: 'metric', platesKg: [1.25, 2.5, 5, 10, 20], dumbbellsKg: [5, 10, 15, 20] }, progress: {}, deload: false, no: 2, done: [], yesterday: [], tomorrow: [], ...o })
const UPPER = ['bench-press', 'barbell-row', 'overhead-press', 'lat-pulldown']
const ses = (date: string, no = 2, sets = 1): SessionLog => {
  const s = startSession(date, 'x', [{ exId: 'db-curl', range: [8, 12], sets: [{ reps: 8, kg: 10, kind: 'work' }], target: { kg: 10, reps: 8 }, first: true }], false, 1)
  return { ...s, no, finishedAt: 2, exercises: [{ ...s.exercises[0], sets: Array.from({ length: sets }, () => ({ reps: 8, kg: 10, at: 1 })) }] }
}
const store = (...l: SessionLog[]) => Object.fromEntries(l.map((s) => [sessionKey(s.date, s.no), s]))

describe('another workout', () => {
  it('trains other muscles than today, big lifts first', () => {
    const r = another(ctx({ done: UPPER })), today = UPPER.map(tabOf)
    expect(r.planned).toHaveLength(4)
    for (const x of r.planned) expect(today, x.exId).not.toContain(tabOf(x.exId))
    expect(getExercise(r.planned[0].exId).big).toBe(true)
    // after squats: no deadlifts, but upper body
    const legs = another(ctx({ done: ['back-squat', 'leg-press'] })).planned.map((x) => x.exId)
    expect(legs).not.toContain('deadlift'); expect(legs.map(tabOf)).toEqual(expect.arrayContaining(['chest', 'back']))
  })
  it('goes easy on what trains tomorrow or trained yesterday', () => {
    for (const near of [{ tomorrow: ['legs' as const] }, { yesterday: ['legs' as const] }]) {
      const r = another(ctx({ done: UPPER, ...near }))
      for (const x of r.planned) if (['quads', 'hamstrings', 'glutes', 'calves'].includes(tabOf(x.exId)!)) { expect(getExercise(x.exId).big).toBe(false); expect(x.sets).toHaveLength(2) }
    }
  })
  it('gets smaller, and never repeats an exercise from today', () => {
    let done = [...UPPER]
    for (const no of [2, 3, 4, 5]) {
      const r = another(ctx({ done, no })), ids = r.planned.map((x) => x.exId)
      expect(ids.some((id) => done.includes(id))).toBe(false)
      if (no > 2) { expect(ids.length).toBeLessThanOrEqual(3); for (const x of r.planned) expect(x.sets.length).toBeLessThanOrEqual(2) }
      done = [...done, ...ids]
    }
  })
  it('works with no equipment, and skips sore spots', () => {
    const r = another(ctx({ gp: { ...gp, equipment: [], injuries: ['knee'] }, done: ['push-up'] }))
    expect(r.planned.length).toBeGreaterThan(0)
    for (const x of r.planned) expect(getExercise(x.exId).avoid).not.toContain('knee')
  })
})

describe('how much is enough', () => {
  it('one under 14, two for teens and new lifters, up to five for experienced adults', () => {
    expect([dayCap({ age: 13, level: 'advanced' }), dayCap({ age: 16, level: 'advanced' }), dayCap({ age: 30, level: 'new' }), dayCap({ age: 30, level: 'beginner' }), dayCap({ age: 30, level: 'advanced' })]).toEqual([1, 2, 2, 3, 5])
  })
  it('says a kind word when the day gets long', () => { expect(tiredNote(12, 2)).toBeUndefined(); expect(tiredNote(30, 2)).toContain('30 sets'); expect(tiredNote(12, 3)).toContain('workout 3') })
})

describe('3 weeks in a row on the same day', () => {
  const T = ['2026-12-08', '2026-12-15', '2026-12-22'], SUN = '2026-12-27', adult = { age: 30, level: 'intermediate' as const }, none = { asked: {} }
  it('asks about that day, and only then', () => {
    expect(habitDay(store(...T.map((d) => ses(d))), none, adult, SUN)).toBe(1)
    expect(habitDay(store(...T.slice(1).map((d) => ses(d))), none, adult, SUN)).toBeUndefined()
    expect(habitDay(store(ses(T[0]), ses('2026-12-16'), ses(T[2])), none, adult, SUN)).toBeUndefined()
    // opened but never done
    expect(habitDay(store(ses(T[0]), ses(T[1]), ses(T[2], 2, 0)), none, adult, SUN)).toBeUndefined()
  })
  it('a no is kept for 12 weeks, a yes is never asked again, and children are never asked', () => {
    const all = store(...T.map((d) => ses(d)))
    expect(habitDay(all, { asked: { 'double:1': '2026-12-20' } }, adult, SUN)).toBeUndefined()
    expect(habitDay(all, { asked: { 'double:1': '2026-09-01' } }, adult, SUN)).toBe(1)
    expect(habitDay(all, { asked: {}, doubles: [1] }, adult, SUN)).toBeUndefined()
    expect(habitDay(all, none, { age: 13, level: 'intermediate' }, SUN)).toBeUndefined()
    expect(habitDay(all, { asked: {}, doubles: [3] }, { age: 16, level: 'advanced' }, SUN)).toBeUndefined()
  })
  it('the day shows it, up to the most for that person', () => {
    expect(isDouble({ doubles: [1] }, adult, T[2])).toBe(true); expect(isDouble({ doubles: [1] }, adult, '2026-12-23')).toBe(false)
    expect(isDouble({ doubles: [0, 1] }, { age: 16, level: 'new' }, T[2])).toBe(false); expect(doubleCap({ age: 13, level: 'new' })).toBe(0)
  })
})

describe('saved beside the day', () => {
  it('has its own place, survives a restart, and does not count as the planned workout', () => {
    const main = { ...ses('2026-12-22'), no: undefined }, all = store(main, ses('2026-12-22', 2), ses('2026-12-22', 3))
    expect(Object.keys(all)).toEqual(['2026-12-22', '2026-12-22#2', '2026-12-22#3'])
    expect(extrasOn(sanitizeState({ sessions: all }).sessions as typeof all, '2026-12-22').map((x) => x.no)).toEqual([2, 3])
    expect(weekArgs({ logs: [], weeks: {}, moves: {}, sessions: store(ses('2026-12-22')) }, '2026-12-21').doneDates).toEqual([])
    expect(cleanPlanner({ doubles: [1, 9, 'x', 4] }).doubles).toEqual([1, 4])
  })
})
