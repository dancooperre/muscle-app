import { getExercise, isHold } from '../data/exercises'
import { nextAbove } from './loading'
import type { Rating, Target } from './progress'
import type { PlannedSet } from './program'
import type { ExerciseLog, SessionLog } from './session'
import { floorLoad, spotOf, type SpotAnswer } from './spot'
import type { Level } from './types'
import { addDays, parseYmd, ymd } from './week'

/** Share of a one-rep max you can lift for this many clean reps (NSCA training load chart). */
const CHART = [1, 0.95, 0.93, 0.9, 0.87, 0.85, 0.83, 0.8, 0.77, 0.75, 0.7, 0.67, 0.66, 0.655, 0.65]
export const pctFor = (reps: number): number => CHART[Math.min(CHART.length, Math.max(1, Math.round(reps))) - 1]
/** Estimated max from one set, counting the clean reps that were left. */
export const estimateMax = (kg: number, reps: number, left = 0): number => kg / pctFor(reps + left)

/** What we know about one exercise. Bodyweight moves keep the best clean reps instead of a weight. */
export interface MaxEst { kg?: number; reps?: number; at: string; /** last day it was tested on purpose */ tested?: string }
export interface StrengthState { /** when the week started. Missing means they said no. */ since?: string }

export interface TestInfo {
  /** clean reps asked for in the test set */
  reps: number
  /** clean reps that should still be left */
  rir: number
  /** counts toward the 2 hard tests a workout can have */
  hard: boolean
  /** which set is the test */
  at: number
  /** their working target before the test */
  was: Target
  /** how the step before the test felt, which sets the test weight */
  felt?: Rating
  /** clean reps they had left after the test set */
  left?: number
}

/** New lifters, under-18s and anyone with a sore spot never get a max test. */
export const isGentle = (w: { level: Level; age: number; injuries: string[] }) => w.level === 'new' || w.age < 18 || w.injuries.length > 0
export const MAX_HARD_TESTS = 2
/** Lifts that did not come up in week 1 are tested the next time they do, for a few weeks. */
const TEST_DAYS = 28

export interface TestCtx {
  strength?: StrengthState
  maxes: Record<string, MaxEst>
  level: Level
  age: number
  injuries: string[]
  date: string
  /** a deload week or a Spent day */
  easyDay: boolean
  loadable: (exId: string) => number[]
}

export function testWeekOn(c: Pick<TestCtx, 'strength' | 'date'>): boolean {
  const since = c.strength?.since
  return !!since && c.date >= since && c.date < ymd(addDays(parseYmd(since), 7))
}
const inWindow = (c: TestCtx) => !!c.strength?.since && c.date >= c.strength.since && c.date < ymd(addDays(parseYmd(c.strength.since), TEST_DAYS))

/** Can this exercise be tested today? Never a heavy barbell press or squat without help. */
export function canTest(e: ExerciseLog, spot: SpotAnswer | undefined, c: TestCtx): boolean {
  const ex = getExercise(e.exId)
  if (!inWindow(c) || c.easyDay || e.source === 'plan' || e.lighter || e.push || ex.custom || isHold(ex)) return false
  if (e.target.kg <= 0 || c.loadable(e.exId).filter((w) => w > 0).length < 3) return false
  const t = c.maxes[e.exId]?.tested
  if (t && t >= c.strength!.since!) return false
  return !(ex.equipment === 'barbell' && spotOf(e.exId) !== 'none' && (spot === undefined || spot === 'neither'))
}

/** Which exercises get a test today: big lifts first, and at most 2 hard ones. */
export function pickTests(s: SessionLog, spot: SpotAnswer | undefined, c: TestCtx): number[] {
  const can = s.exercises.map((_, i) => i).filter((i) => canTest(s.exercises[i], spot, c))
  if (isGentle(c)) return can
  const big = (i: number) => (getExercise(s.exercises[i].exId).big ? 0 : 1)
  return [...can].sort((a, b) => big(a) - big(b) || a - b).slice(0, MAX_HARD_TESTS).sort((a, b) => a - b)
}

const near = (list: number[], kg: number) => floorLoad(list.filter((w) => w > 0), kg)
/** Work up in steps: light, medium, the test set, then the rest of the day's sets a little lighter. */
export function buildTest(e: ExerciseLog, c: TestCtx, trueMax = false): ExerciseLog {
  const ex = getExercise(e.exId), list = c.loadable(e.exId), gentle = isGentle(c)
  const max3 = trueMax && c.level === 'advanced' && !gentle && ex.big
  const reps = max3 ? 3 : !gentle && ex.big ? 5 : 8
  const rir = gentle ? 2 : ex.big ? 0 : 1
  // a normal working weight leaves about 3 reps, so that tells us where to aim
  const guess = c.maxes[e.exId]?.kg ?? estimateMax(e.target.kg, e.range[0], 3)
  const kg = near(list, guess * pctFor(reps + rir))
  const ramp: PlannedSet[] = [{ reps: 8, kg: near(list, kg * 0.5), kind: 'ramp' }, { reps: ex.big ? 3 : 5, kg: near(list, kg * 0.8), kind: 'ramp' }]
  const plan: PlannedSet[] = [...ramp, { reps, kg, kind: 'test', rir }, ...afterTest(e, list, kg)]
  return { ...e, plan, target: { kg, reps }, test: { reps, rir, hard: !gentle, at: ramp.length, was: e.test?.was ?? e.base ?? { kg: e.target.kg, reps: e.target.reps } } }
}
const afterTest = (e: ExerciseLog, list: number[], kg: number): PlannedSet[] =>
  Array.from({ length: Math.max(1, e.plan.length - 2) }, () => ({ reps: e.range[0], kg: near(list, kg * 0.85), kind: 'back' as const }))

const patch = (s: SessionLog, i: number, f: (e: ExerciseLog) => ExerciseLog): SessionLog => ({ ...s, exercises: s.exercises.map((e, k) => (k === i ? f(e) : e)) })

/** A question to answer right now: how the medium step felt, or how many reps were left after the test. */
export function testQuestion(s: SessionLog): { i: number; ask: 'felt' | 'left' } | undefined {
  for (let i = 0; i < s.exercises.length; i++) {
    const e = s.exercises[i], t = e.test
    if (!t) continue
    if (t.felt === undefined && e.sets.length === t.at) return { i, ask: 'felt' }
    if (t.left === undefined && e.sets.length > t.at) return { i, ask: 'left' }
  }
  return undefined
}
/** Easy goes about 10% up, Hard about 10% down. Always something they can load. */
export function answerFelt(s: SessionLog, i: number, felt: Rating, loadable: number[]): SessionLog {
  return patch(s, i, (e) => {
    if (!e.test) return e
    const was = e.plan[e.test.at].kg
    const up = Math.max(near(loadable, was * 1.1), nextAbove(loadable, was) ?? was)
    const kg = felt === 'easy' ? up : felt === 'hard' ? near(loadable, was * 0.9) : was
    const back = near(loadable, kg * 0.85)
    return { ...e, target: { ...e.target, kg }, plan: e.plan.map((p, k) => (k === e.test!.at ? { ...p, kg } : k > e.test!.at ? { ...p, kg: back } : p)), test: { ...e.test, felt } }
  })
}
/** Working weight from an estimated max: 70 to 75% on big lifts, 65 to 70% on smaller ones, never above what they can load. */
export function startFromMax(maxKg: number, big: boolean, level: Level, loadable: number[]): number {
  const pct = big ? (level === 'new' ? 0.7 : 0.75) : level === 'new' ? 0.65 : 0.7
  return near(loadable, maxKg * pct)
}
/** The test is done: work out the estimated max and next week's weight. */
export function answerLeft(s: SessionLog, i: number, left: number, c: { loadable: number[]; level: Level }): SessionLog {
  return patch(s, i, (e) => {
    const set = e.test && e.sets[e.test.at]
    if (!e.test || !set) return e
    const max = estimateMax(set.kg, set.reps, left)
    const ex = getExercise(e.exId)
    const kg = startFromMax(max, ex.big, c.level, c.loadable)
    return {
      ...e, test: { ...e.test, left }, rating: left >= 3 ? 'easy' : 'ideal', next: { kg, reps: e.range[0] },
      why: `Your test set of ${set.reps} clean reps gives an estimated max. We start you at about ${Math.round((kg / max) * 100)}% of it, so there is room to build.`,
    }
  })
}
/** Skipping a step cancels the test, and the sets go back to normal. It comes up again another day. */
export function cancelTest(s: SessionLog, i: number): SessionLog {
  const e = s.exercises[i]
  if (!e?.test || e.test.left !== undefined) return s
  const was = e.test.was
  return patch(s, i, (x) => ({ ...x, test: undefined, target: was, plan: x.plan.map((p, k) => (k < x.sets.length || p.kind === 'ramp' ? p : { reps: was.reps, kg: was.kg, kind: 'work' as const })) }))
}

/** Reps we count as left from how the exercise was rated. */
const LEFT: Record<Rating, number> = { easy: 3, ideal: 1, hard: 0 }
/**
 * Keeps the estimate fresh from normal workouts, so nobody needs another test week.
 * It moves up right away. It only comes down after a Hard day that was clearly under it, and then halfway.
 */
export function learnMax(prev: MaxEst | undefined, e: ExerciseLog, date: string): MaxEst | undefined {
  const ex = getExercise(e.exId)
  if (ex.custom || isHold(ex) || !e.sets.length) return prev
  if (e.test?.left !== undefined) {
    const t = e.sets[e.test.at]
    return t ? { kg: estimateMax(t.kg, t.reps, e.test.left), at: date, tested: date } : prev
  }
  if (e.test) return prev
  const sets = e.sets.filter((_, k) => e.plan[k]?.kind !== 'ramp')
  if (ex.equipment === 'bands') return prev
  const loaded = sets.filter((x) => x.kg > 0)
  if (!loaded.length) {
    const reps = Math.max(0, ...sets.map((x) => x.reps))
    return ex.equipment === 'bodyweight' || ex.equipment === 'pullup' ? (reps > (prev?.reps ?? 0) ? { ...prev, reps, at: date } : prev) : prev
  }
  // moves with added weight on top of body weight have no honest percentage
  if (ex.equipment === 'bodyweight' || ex.equipment === 'pullup') return prev
  const good = loaded.filter((x) => x.reps <= 10)
  if (!good.length || !e.rating) return prev
  const est = Math.max(...good.map((x) => estimateMax(x.kg, x.reps, LEFT[e.rating!])))
  if (prev?.kg === undefined || est > prev.kg + 1e-6) return { ...prev, kg: est, at: date }
  if (e.rating === 'hard' && !e.base && !e.lighter && est < prev.kg * 0.95) return { ...prev, kg: (prev.kg + est) / 2, at: date }
  return prev
}
/** Update the estimate after a rating, a test or a fix. Repeating it always starts from the value before this workout. */
export function applyMax(s: SessionLog, i: number, cur: MaxEst | undefined, date: string): { session: SessionLog; max?: MaxEst } {
  const e = s.exercises[i]
  if (!e) return { session: s }
  const before: MaxEst | undefined = e.max && cur ? { ...cur, kg: e.max.was } : cur
  const next = learnMax(before, e, date)
  if (!next) return { session: s }
  if (next.kg === undefined) return { session: s, max: next.reps !== undefined ? next : undefined }
  return { session: patch(s, i, (x) => ({ ...x, max: { was: before?.kg, now: next.kg! } })), max: next }
}
/** Their own number is well above what the estimate says is a good working weight. Said once. */
export const isHeavyPick = (kg: number, max: MaxEst | undefined): boolean => max?.kg !== undefined && kg > max.kg * 0.85 + 1e-6
