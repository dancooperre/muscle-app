import { describe, expect, it } from 'vitest'
import { makeBackup, parseBackup } from './backup'
import { aboutWeight, carryOn, cleanGoals, goalLine, goalName, goalYear, kindsFor, liftsFor, mostWorkouts, reviewDue, reviewYears, shownGoals, sortGoals, standing, weightRoom, workoutPicks, yearReview, type GoalSource, type MyGoal } from './mygoals'
import { sanitizeState } from './sanitize'
import type { SessionLog } from './session'
import { addDays, parseYmd, ymd } from './week'

const lift = (date: string, exId = 'bench-press', kg = 60, reps = 5) => ({ date, startedAt: 1, finishedAt: 2, exercises: [{ exId, sets: [{ reps, kg, at: 1 }], plan: [{ kind: 'work' }], range: [6, 10], target: { kg, reps } }] }) as unknown as SessionLog
const src = (l: SessionLog[], more: Partial<GoalSource> = {}): GoalSource => ({ sessions: Object.fromEntries(l.map((s) => [s.date, s])), logs: [], weights: {}, planner: { since: l[0]?.date }, ...more })
const goal = (g: Partial<MyGoal>): MyGoal => ({ id: g.id ?? 'a', kind: 'workouts', made: '2026-02-01', due: '2026-12-31', ...g })
/** Two workouts a week from a day on. */
const twice = (from: string, weeks: number) => Array.from({ length: weeks * 2 }, (_, k) => lift(ymd(addDays(parseYmd(from), Math.floor(k / 2) * 7 + (k % 2) * 3))))

describe('which goals someone can set', () => {
  it('has no body weight and no weight on the bar under 18', () => {
    for (const age of [13, 14, 17]) for (const k of ['weight', 'lift'] as const) expect(kindsFor({ age })).not.toContain(k)
    expect(kindsFor({ age: 13 })).toEqual(['workouts', 'weeks', 'reps', 'own'])
    expect(kindsFor({ age: 16 })).toEqual(['workouts', 'weeks', 'stronger', 'reps', 'own'])
    expect(kindsFor({ age: 18 })).toEqual(['workouts', 'weeks', 'stronger', 'reps', 'lift', 'weight', 'own'])
    expect(kindsFor({})).toEqual(kindsFor({ age: 13 })) // no age yet: the careful list
    expect(kindsFor({ age: 30 }, true)).not.toContain('weight')
  })
  it('hides goals that do not fit their age, also in the look back, and deletes none', () => {
    const l = [goal({ id: 'w', kind: 'weight', kg: 80, from: 75 }), goal({ id: 'n', n: 5 })]
    expect(shownGoals(l, { age: 16 }).map((g) => g.id)).toEqual(['n'])
    expect(shownGoals(l, { age: 30 })).toHaveLength(2)
  })
  it('never asks for more workouts than their plan has', () => {
    for (const days of [1, 3, 6]) for (const today of ['2026-01-01', '2026-09-30', '2026-12-31']) {
      const due = `${goalYear(today)}-12-31`, most = mostWorkouts(days, today, due)
      for (const n of workoutPicks(days, today, due)) { expect(n).toBeGreaterThan(0); expect(n).toBeLessThanOrEqual(most) }
    }
    expect(mostWorkouts(4, '2027-01-01', '2027-12-31')).toBe(208)
  })
  it('keeps body weight at a healthy pace and above the healthy weight for their height', () => {
    const y = weightRoom({ heightCm: 180 }, 80, '2027-01-01', '2027-12-31')
    expect(y.max).toBeCloseTo(92); expect(y.min).toBeCloseTo(68)
    const short = weightRoom({ heightCm: 180 }, 80, '2026-09-01', '2026-09-28')
    expect(short.max).toBeCloseTo(81.6); expect(short.min).toBeCloseTo(76.8)
    expect(weightRoom({ heightCm: 180 }, 62, '2027-01-01', '2027-12-31').min).toBeCloseTo(18.5 * 3.24)
    expect(weightRoom({ heightCm: 180 }, 55, '2027-01-01', '2027-12-31').min).toBe(55) // already light: only up
  })
  it('leaves out exercises for a sore spot, and measures "stronger" only on what they did', () => {
    const s = src([lift('2026-03-01')])
    expect(liftsFor(s, 'stronger', '2026-03-02')).toEqual(['bench-press'])
    expect(liftsFor(s, 'stronger', '2026-02-01')).toEqual([])
    expect(liftsFor(s, 'stronger', '2026-03-02', ['shoulder'])).toEqual([])
    expect(liftsFor(s, 'reps', '2026-03-02', ['wrist'])).not.toContain('push-up')
  })
  it('sees words about losing weight', () => {
    for (const t of ['Lose 20 pounds', 'get skinny', 'weigh 120 lbs']) expect(aboutWeight(t), t).toBe(true)
    for (const t of ['Run a mile', 'Learn to squat', 'Eat breakfast every day']) expect(aboutWeight(t), t).toBe(false)
  })
  it('a goal from October on is for the next year', () => {
    expect([goalYear('2026-09-30'), goalYear('2026-10-01'), goalYear('2026-12-31'), goalYear('2027-01-01')]).toEqual([2026, 2027, 2027, 2027])
  })
})

describe('how far a goal is', () => {
  it('counts workouts from the day it was set, until the day it looks at', () => {
    const s = src(twice('2026-01-19', 10)), g = goal({ n: 6 })
    expect(standing(g, s, '2026-02-06')).toMatchObject({ now: 2 })
    expect(standing(g, s, '2026-12-31').done).toBe('2026-02-19')
    expect(standing(g, s, '2026-02-18').done).toBeUndefined()
    expect(standing(goal({ kind: 'weeks', n: 3 }), s, '2026-12-31').done).toBe('2026-02-19')
  })
  it('lift, stronger and reps look at what they did after they set it', () => {
    const s = src([lift('2026-01-10', 'bench-press', 60), lift('2026-03-10', 'bench-press', 64), lift('2026-05-10', 'bench-press', 70)])
    const l = goal({ kind: 'lift', exId: 'bench-press', kg: 70, from: 60 })
    expect(standing(l, s, '2026-04-01').at).toBeCloseTo(0.4)
    expect(standing(l, s, '2026-06-01').done).toBe('2026-05-10')
    const st = goal({ kind: 'stronger', exId: 'bench-press', n: 10, from: 60 / 0.87 })
    expect(standing(st, s, '2026-04-01').done).toBeUndefined()
    expect(goalLine(st, standing(st, s, '2026-04-01'), 'metric')).toBe('6% stronger so far')
    expect(standing(st, s, '2026-06-01').done).toBe('2026-05-10')
    const r = src([lift('2026-03-01', 'push-up', 0, 12), lift('2026-04-01', 'push-up', 0, 20)]), g = goal({ kind: 'reps', exId: 'push-up', n: 20, from: 10 })
    expect(standing(g, r, '2026-03-15')).toMatchObject({ at: 0.2, now: 12 })
    expect(standing(g, r, '2026-04-15').done).toBe('2026-04-01')
  })
  it('body weight uses the average of the week, up or down', () => {
    const w = { '2026-03-01': 80, '2026-03-02': 80, '2026-03-03': 84, '2026-04-01': 82, '2026-04-02': 82.2 }
    const up = goal({ kind: 'weight', kg: 82, from: 80 })
    expect(standing(up, src([], { weights: w }), '2026-03-05').done).toBeUndefined() // one heavy day is not it
    expect(standing(up, src([], { weights: w }), '2026-04-05').done).toBe('2026-04-01')
    expect(standing(goal({ kind: 'weight', kg: 76, from: 80 }), src([], { weights: { '2026-03-01': 78 } }), '2026-04-05').at).toBeCloseTo(0.5)
  })
  it('own goals are ticked by hand', () => {
    const g = goal({ kind: 'own', text: 'Run a mile', far: 1 }), s = src([])
    expect(standing(g, s, '2026-12-31').at).toBeCloseTo(0.4)
    expect(standing({ ...g, done: '2026-06-01' }, s, '2026-12-31')).toEqual({ done: '2026-06-01', at: 1 })
  })
  it('says every goal in plain words', () => {
    expect(goalName(goal({ n: 100 }), 'imperial')).toBe('Do 100 workouts')
    expect(goalName(goal({ kind: 'lift', exId: 'bench-press', kg: 61.235 }), 'imperial')).toMatch(/^Lift 135 lb on /)
  })
})

describe('the year in review', () => {
  const s = src(twice('2026-01-19', 10))
  const goals = [goal({ id: 'yes', n: 6 }), goal({ id: 'far', n: 100 }), goal({ id: 'gone', n: 9, gone: '2026-05-01' }), goal({ id: 'new', made: '2027-01-02', due: '2027-12-31', n: 5 })]
  it('puts reached goals and the ones on their way apart, as they stood at the end of the year', () => {
    const r = yearReview(2026, goals, s, '2027-01-05')!
    expect(r).toMatchObject({ from: '2026-01-19', to: '2026-12-31', part: true, story: { workouts: 20 }, weeks: 10 })
    expect(r.done.map((x) => x.goal.id)).toEqual(['yes'])
    expect(r.going.map((x) => x.goal.id)).toEqual(['far'])
    expect(r.badges.map((b) => b.id)).toContain('workouts:10')
  })
  it('a goal that went on shows in the year it was reached, not again after that', () => {
    const g = [goal({ n: 22 })], more = src([...twice('2026-01-19', 10), ...twice('2027-01-04', 4)])
    expect(yearReview(2026, g, more, '2028-01-02')!.going).toHaveLength(1)
    expect(yearReview(2027, g, more, '2028-01-02')!.done).toHaveLength(1)
    expect(yearReview(2028, g, more, '2028-01-02')!.done).toHaveLength(0)
  })
  it('letting go during the look back keeps it on that page', () => {
    expect(yearReview(2026, [goal({ n: 100, gone: '2027-01-02' })], s, '2027-01-02')!.going).toHaveLength(1)
  })
  it('comes in January and February, until it is done, and waits after Later', () => {
    const due = (today: string, asked = {}) => reviewDue(goals, s, asked, today)
    expect(due('2026-12-31')).toBeUndefined()
    expect(due('2027-01-01')).toBe(2026)
    expect(due('2027-02-28')).toBe(2026)
    expect(due('2027-03-01')).toBeUndefined()
    expect(due('2027-01-05', { 'review:2026': '2027-01-01' })).toBeUndefined()
    expect(due('2027-01-03', { 'reviewlater:2026': '2027-01-01' })).toBeUndefined()
    expect(due('2027-01-04', { 'reviewlater:2026': '2027-01-01' })).toBe(2026)
  })
  it('is not shown to someone who started this year or did nothing yet', () => {
    expect(reviewDue([], src(twice('2027-01-01', 1)), {}, '2027-01-20')).toBeUndefined()
    expect(reviewDue([], src([], { planner: { since: '2026-12-30' } }), {}, '2027-01-02')).toBeUndefined()
    expect(reviewYears([], src([]), '2027-01-02')).toEqual([])
    expect(reviewYears(goals, s, '2027-01-02')).toEqual([2027, 2026])
  })
  it('open goals go on until the end of the new year, the others stay as they are', () => {
    const l = carryOn(goals, s, '2027-01-03')
    expect(l.map((g) => g.due)).toEqual(['2026-12-31', '2027-12-31', '2026-12-31', '2027-12-31'])
    expect(sortGoals(l, s, '2027-01-03').open.map((x) => x.goal.id)).toEqual(['far', 'new'])
  })
})

describe('saved goals', () => {
  it('come along in the backup, and damaged ones are dropped', () => {
    const good = [goal({ id: 'a', n: 50 }), goal({ id: 'b', kind: 'own', text: 'Run a mile', far: 2 }), goal({ id: 'c', kind: 'stronger', exId: 'bench-press', n: 10, from: 70 })]
    const r = parseBackup(JSON.stringify(makeBackup(JSON.stringify({ state: { goals: good }, version: 7 }), null)), 7)
    expect(r.ok && sanitizeState(JSON.parse(r.storeJson).state).goals).toEqual(good)
    expect(cleanGoals([null, 5, { id: 'x' }, { ...good[0], n: -1 }, { ...good[0], made: 'soon' }, { ...good[2], exId: 'nope' }, { ...good[1], text: '  ' }, good[0], good[0]])).toEqual([good[0]])
    expect(cleanGoals('x')).toEqual([])
  })
})
