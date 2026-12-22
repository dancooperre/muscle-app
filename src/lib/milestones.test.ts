import { describe, expect, it } from 'vitest'
import { awayFor, countSize, countsUpTo, earned, monthsAfter, nextCount, story, timeTrack, workoutTrack, yearSize, yearlyDue, type Source } from './milestones'
import { startSession, type SessionLog } from './session'
import { addDays, parseYmd, ymd } from './week'

const START = '2025-01-06' // a Monday
const on = (n: number) => ymd(addDays(parseYmd(START), n))
const day = (date: string, kg = 60, reps = 8): SessionLog => {
  const s = startSession(date, 'Upper', [{ exId: 'bench-press', range: [6, 10], sets: [{ reps: 8, kg, kind: 'work' }], target: { kg, reps: 8 }, first: false }], false, 1)
  return { ...s, finishedAt: 2, exercises: [{ ...s.exercises[0], sets: [{ reps, kg, at: 1 }], rating: 'ideal' }] }
}
/** `n` workouts, one every `gap` days. */
const did = (n: number, gap = 2, from = 0): Source => ({ sessions: Object.fromEntries(Array.from({ length: n }, (_, k) => [on(from + k * gap), day(on(from + k * gap))])), logs: [], weights: {}, planner: { since: START } })
const ids = (s: Source, today: string) => earned(s, today).map((b) => b.id)

describe('the ladder never runs out', () => {
  it('has the landmarks Dan asked for, then goes on for ever', () => {
    expect(countsUpTo(7000)).toEqual([1, 10, 25, 50, 100, 250, 500, 750, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 6000, 7000])
    for (const n of [0, 999, 1000, 1499, 5000, 123456]) expect(nextCount(n)).toBeGreaterThan(n)
  })
  it('100, 500, every 1,000 and years 1, 5, 10 and on are the big ones', () => {
    expect(countsUpTo(3000).filter((n) => countSize(n) === 'big')).toEqual([100, 500, 1000, 2000, 3000])
    expect([1, 2, 3, 4, 5, 10, 15, 20, 25].filter((y) => yearSize(y) === 'big')).toEqual([1, 5, 10, 15, 20, 25])
  })
})

describe('what counts', () => {
  it('nothing yet, then the first workout', () => {
    expect(ids(did(0), START)).toEqual([]); expect(ids(did(1), START)).toEqual(['workouts:1'])
  })
  it('two workouts on one day count once, and an unfinished one does not count', () => {
    const s = did(1); s.logs = [{ id: 'a', date: START, activity: 'lifting', mins: 30, feel: 'fresh', lift: {} } as never]
    s.sessions[on(2)] = { ...day(on(2)), finishedAt: undefined }
    expect(ids(s, on(9))).toEqual(['workouts:1'])
  })
  it('the first personal best is more weight, or more reps with the same weight', () => {
    const s = did(3); expect(ids(s, on(9))).not.toContain('best')
    s.sessions[on(8)] = day(on(8), 60, 9); expect(earned(s, on(9)).find((b) => b.id === 'best')).toMatchObject({ date: on(8), text: expect.stringMatching(/bench/i) })
  })
  it('1 month, 6 months and years', () => {
    const s = did(200)
    expect(ids(s, monthsAfter(START, 1))).toContain('time:1'); expect(ids(s, monthsAfter(START, 5))).not.toContain('time:6')
    expect(earned(s, monthsAfter(START, 12)).find((b) => b.id === 'time:12')).toMatchObject({ size: 'big', text: 'Congrats, you made it to the end of your first year.' })
  })
  it('a year off is not counted, and takes nothing away', () => {
    const a = did(20), b = did(20, 3, 800); const s = { ...a, sessions: { ...a.sessions, ...b.sessions } }
    expect(ids(s, monthsAfter(START, 24)).filter((x) => x.startsWith('time'))).toEqual(['time:1', 'time:6', 'time:12'])
    expect(ids(s, monthsAfter(START, 36))).toContain('time:24')
  })
  it('the last day of a short month works', () => { expect(monthsAfter('2026-01-31', 1)).toBe('2026-02-28'); expect(monthsAfter('2028-02-29', 12)).toBe('2029-02-28') })
})

describe('how close the next badge is', () => {
  it('names it, says how many are left, and always shows a big one ahead', () => {
    expect(workoutTrack(1)).toMatchObject({ name: '10 workouts', left: '9 more workouts' })
    expect(workoutTrack(24).left).toBe('1 more workout')
    for (const n of [0, 1, 9, 10, 99, 100, 260, 999, 1000, 4999, 9000]) {
      const t = workoutTrack(n), k = t.dots.findIndex((d) => !d.got)
      expect(t.dots.slice(k).some((d) => d.size === 'big'), String(n)).toBe(true)
      // the filled part ends between the last badge and the next one
      expect(t.at * t.dots.length).toBeGreaterThanOrEqual(k); expect(t.at * t.dots.length).toBeLessThan(k + 1)
    }
  })
  it('time: days left, and the workouts it still needs', () => {
    expect(timeTrack(did(3), on(10))).toMatchObject({ name: '1 month', left: '21 more days' })
    expect(timeTrack(did(3), monthsAfter(START, 3))).toMatchObject({ name: '6 months', left: 'about 3 more months' })
    expect(timeTrack(did(30), monthsAfter(START, 30))).toMatchObject({ name: '2 years', left: 'about 6 more months' })
    expect(timeTrack(did(3), monthsAfter(START, 5))).toMatchObject({ left: '30 more days and at least 3 more workouts' })
  })
})

describe('looking back', () => {
  it('shows the first weight against the best, and the exercise done most', () => {
    const s = did(5); s.sessions[on(8)] = day(on(8), 75)
    expect(story(s, START, on(30))).toMatchObject({ workouts: 5, favourite: 'bench-press', lifts: [{ exId: 'bench-press', first: { kg: 60 }, best: { kg: 75 } }] })
  })
  it('welcomes someone after 2 weeks away', () => { expect(awayFor(did(1), on(13))).toBeUndefined(); expect(awayFor(did(1), on(14))).toBe(14); expect(awayFor(did(0), on(90))).toBeUndefined() })
})

describe('once a year', () => {
  it('asks from the first Sunday after the anniversary, once', () => {
    const s = did(1) // anniversary: Tuesday January 6, 2026, so Sunday the 11th
    expect(yearlyDue(s, {}, '2026-01-10')).toBeUndefined(); expect(yearlyDue(s, {}, '2026-01-11')).toBe(1); expect(yearlyDue(s, {}, '2026-02-01')).toBe(1)
    expect(yearlyDue(s, { 'year:1': '2026-01-11' }, '2026-06-01')).toBeUndefined(); expect(yearlyDue(s, { 'year:1': '2026-01-11' }, '2027-01-10')).toBe(2)
  })
})
