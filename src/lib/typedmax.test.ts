import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getExercise } from '../data/exercises'
import { useStore } from '../store'
import { workoutDates } from './milestones'
import { liftHistory, personalRecords } from './records'
import { sanitizeState } from './sanitize'
import { MAX_LIFTS, cleanTyped, hasMax, learnTyped, maxDue, nextEmpty, okDay } from './typedmax'
import { addDays, ymd } from './week'

// the store saves to the phone, and tests have no phone
vi.hoisted(() => {
  const m = new Map<string, string>()
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } })
})

const T = ymd(new Date()), tomorrow = ymd(addDays(new Date(), 1))
beforeEach(() => useStore.getState().reset())
describe('days', () => {
  it('takes today and earlier, never a day that has not come', () => {
    expect(okDay(T)).toBe(true); expect(okDay('2024-02-29')).toBe(true)
    for (const d of [tomorrow, '2025-02-30', '1999-01-01', '', 'x', '2026-13-01']) expect(okDay(d), d).toBe(false)
  })
  it('does not save a weigh-in, a waist or a max in the future', () => {
    const s = useStore.getState()
    s.setWeight(tomorrow, 80); s.setWaist(tomorrow, 90); s.addTyped({ exId: 'bench-press', date: tomorrow, kg: 100, reps: 1 }); s.setWeight('2026-01-05', 79)
    expect(useStore.getState()).toMatchObject({ weights: { '2026-01-05': 79 }, waists: {}, typedMax: [], maxes: {} })
  })
})
describe('typing in a max', () => {
  it('works out the estimated max, and shows in records and charts, but is no workout', () => {
    useStore.getState().addTyped({ exId: 'bench-press', date: '2026-06-01', kg: 87, reps: 5 })
    const s = useStore.getState()
    expect(s.maxes['bench-press']).toMatchObject({ at: '2026-06-01', tested: '2026-06-01' })
    expect(s.maxes['bench-press'].kg).toBeCloseTo(100, 5)
    const h = liftHistory({}, [], s.typedMax)
    expect(personalRecords(h)[0]).toMatchObject({ exId: 'bench-press', best: { kg: 87, reps: 5 } })
    expect(workoutDates(s)).toEqual([])
  })
  it('an older day never replaces a newer estimate', () => {
    const t = { id: 'a', exId: 'bench-press', date: '2026-01-01', kg: 150, reps: 1 }
    expect(learnTyped({ kg: 100, at: '2026-05-01' }, t)).toEqual({ kg: 100, at: '2026-05-01' })
    expect(learnTyped({ reps: 9, at: '2025-05-01' }, { ...t, exId: 'pull-up', kg: 0, reps: 12 })).toMatchObject({ reps: 12 })
  })
  it('a deleted typing mistake no longer steers the weights', () => {
    const s = useStore.getState()
    s.setMax('bench-press', { kg: 90, at: '2026-01-01' })
    s.addTyped({ exId: 'bench-press', date: '2026-02-01', kg: 500, reps: 5 }); s.addTyped({ exId: 'bench-press', date: '2026-03-01', kg: 87, reps: 5 })
    const [bad, good] = useStore.getState().typedMax
    s.removeTyped(bad.id)
    expect(useStore.getState().maxes['bench-press'].kg).toBeCloseTo(100, 5)
    s.removeTyped(good.id)
    expect(useStore.getState()).toMatchObject({ typedMax: [], maxes: { 'bench-press': { kg: 90, at: '2026-01-01' } } })
  })
  it('a new max sets the weight for their reps, and deleting it brings the old one back', () => {
    const s = useStore.getState(), old = { kg: 50, reps: 8 }, next = { kg: 75, reps: 6 }
    s.setProgress('bench-press', old)
    s.addTyped({ exId: 'bench-press', date: '2026-02-01', kg: 100, reps: 1, next })
    expect(useStore.getState().maxes['bench-press']).toMatchObject({ kg: 100, real: true })
    expect(useStore.getState().progress['bench-press']).toEqual(next)
    s.addTyped({ exId: 'bench-press', date: '2026-01-01', kg: 60, reps: 1, next: { kg: 45, reps: 6 } })
    expect(useStore.getState().progress['bench-press']).toEqual(next)
    for (const t of useStore.getState().typedMax) s.removeTyped(t.id)
    expect(useStore.getState().progress['bench-press']).toEqual(old)
  })
  it('offers only the main lifts and pull-ups, but keeps what they typed before', () => {
    expect(MAX_LIFTS.some((e) => e.id === 'plank' || e.id === 'db-curl' || ['bands', 'cables'].includes(e.equipment))).toBe(false)
    expect(cleanTyped([{ id: 'a', date: '2026-06-01', exId: 'db-curl', kg: 20, reps: 5 }])).toHaveLength(1)
    expect(getExercise(MAX_LIFTS[0].id).big).toBe(true)
  })
  it('asks again after 6 months, and not for a month after "not now"', () => {
    const c = { start: '2026-01-10', maxes: {}, typed: [] }
    expect(maxDue({ ...c, today: '2026-07-09' })).toBe(false)
    expect(maxDue({ ...c, today: '2026-07-10' })).toBe(true)
    expect(maxDue({ ...c, today: '2026-07-20', quiet: '2026-07-10' })).toBe(false)
    expect(maxDue({ ...c, today: '2026-08-10', quiet: '2026-07-10' })).toBe(true)
    expect(maxDue({ ...c, typed: [{ id: 'a', exId: 'bench-press', date: '2026-07-01', kg: 80, reps: 3 }], today: '2026-07-20' })).toBe(false)
    expect(maxDue({ maxes: {}, typed: [], today: T })).toBe(false)
  })
  it('keeps good saved ones and drops the rest', () => {
    const ok = { id: 'a', date: '2026-06-01', exId: 'bench-press', kg: 80, reps: 5 }
    expect(cleanTyped([ok, { ...ok, date: tomorrow }, { ...ok, exId: 'nose' }, { ...ok, reps: 0 }, null, 4])).toEqual([ok])
    expect((sanitizeState({ typedMax: [ok] }) as { typedMax: unknown }).typedMax).toEqual([ok])
  })
  it('the Maxes list goes on to the next lift with no max, and stops after the last', () => {
    const m = { 'back-squat': { kg: 140, at: '2026-12-01' } }
    expect(nextEmpty(m, 'bench-press')).toBe('deadlift'); expect(nextEmpty({}, 'bench-press')).toBe('back-squat')
    expect(nextEmpty({}, MAX_LIFTS[MAX_LIFTS.length - 1].id)).toBeUndefined()
    expect(hasMax({ reps: 8, at: '2026-12-01' })).toBe(true); expect(hasMax({ at: '2026-12-01' })).toBe(false)
  })
})
