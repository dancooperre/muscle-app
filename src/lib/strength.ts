import { getExercise, isHold } from '../data/exercises'
import { isMain, needsHelp } from '../data/mainlifts'
import { SAME_KG, nextAbove } from './loading'
import type { Rating, Target } from './progress'
import type { PlannedSet } from './program'
import type { ExerciseLog, SessionLog } from './session'
import { floorLoad, type SpotAnswer } from './spot'
import type { Level } from './types'
import { addDays, parseYmd, ymd } from './week'

/** Share of a one-rep max you can lift for this many clean reps (NSCA training load chart). */
const CHART = [1, 0.95, 0.93, 0.9, 0.87, 0.85, 0.83, 0.8, 0.77, 0.75, 0.7, 0.67, 0.66, 0.655, 0.65]
export const pctFor = (reps: number): number => CHART[Math.min(CHART.length, Math.max(1, Math.round(reps))) - 1]
/** Estimated max from one set, counting the clean reps that were left. */
export const estimateMax = (kg: number, reps: number, left = 0): number => kg / pctFor(reps + left)

/** What we know about one exercise. Bodyweight moves keep the best clean reps instead of a weight. */
export interface MaxEst { kg?: number; reps?: number; at: string; /** last day it was tested on purpose */ tested?: string; /** a real one-rep max, not worked out from more reps */ real?: boolean }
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

/** Everyone can find a max, at every age and level. Under 18 a trained adult has to be next to them (NSCA youth statement, 2009). */
export const needsAdult = (age: number): boolean => age < 18
export const MAX_HARD_TESTS = 2
/** Seconds of rest before a try. */
export const TRY_REST = 180
/** Tries at one max in a workout. */
export const MAX_TRIES = 5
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

/** A main lift that is due for a max, whoever is there to help. */
function dueForMax(e: ExerciseLog, c: TestCtx): boolean {
  const ex = getExercise(e.exId)
  if (!inWindow(c) || c.easyDay || e.source === 'plan' || e.lighter || e.push || ex.custom || !isMain(ex)) return false
  if (ex.avoid.some((a) => c.injuries.includes(a))) return false // not on a sore spot
  if (e.target.kg <= 0 || c.loadable(e.exId).filter((w) => w > 0).length < 3) return false
  const t = c.maxes[e.exId]?.tested
  if (t && t >= c.strength!.since!) return false
  return true
}
const alone = (spot: SpotAnswer | undefined) => spot === undefined || spot === 'neither'
/** Can they find a max on this one today? Never a barbell press or squat without help. */
export const canTest = (e: ExerciseLog, spot: SpotAnswer | undefined, c: TestCtx): boolean => dueForMax(e, c) && !(needsHelp(e.exId) && alone(spot))
/** Main lifts that would get a max today if someone could spot them. */
export const waitsForHelp = (s: SessionLog, spot: SpotAnswer | undefined, c: TestCtx): number[] => s.exercises.flatMap((e, i) => (dueForMax(e, c) && !canTest(e, spot, c) ? [i] : []))

/** Which lifts get a max today: at most 2, in the order of the workout. */
export function pickTests(s: SessionLog, spot: SpotAnswer | undefined, c: TestCtx): number[] {
  return s.exercises.map((_, i) => i).filter((i) => canTest(s.exercises[i], spot, c)).slice(0, MAX_HARD_TESTS)
}

const near = (list: number[], kg: number) => floorLoad(list.filter((w) => w > 0), kg)
const above = (list: number[], kg: number, want: number) => { const w = near(list, want); return w > kg + SAME_KG ? w : nextAbove(list, kg) ?? kg }
/** Work up in lighter sets, then one rep at a time. The rest of the day's sets use a percentage of the max. */
export function buildTest(e: ExerciseLog, c: TestCtx): ExerciseLog {
  const list = c.loadable(e.exId)
  // a normal working weight leaves about 3 reps, so that tells us where to aim
  const guess = c.maxes[e.exId]?.kg ?? estimateMax(e.target.kg, e.range[0], 3)
  const step = (reps: number, pct: number): PlannedSet => ({ reps, kg: near(list, guess * pct), kind: 'ramp' })
  const few = getExercise(e.exId).power // tired reps teach bad ones on the explosive lifts
  const ramp = [step(few ? 3 : 8, 0.5), step(few ? 2 : 3, 0.7), step(1, 0.85)]
  const kg = above(list, ramp[2].kg, guess * 0.95)
  const plan: PlannedSet[] = [...ramp, { reps: 1, kg, kind: 'test', rir: 0 }, ...afterTest(e, list, guess, c.level)]
  return { ...e, plan, target: { kg, reps: 1 }, test: { reps: 1, rir: 0, hard: true, at: ramp.length, was: e.test?.was ?? e.base ?? { kg: e.target.kg, reps: e.target.reps } } }
}
const afterTest = (e: ExerciseLog, list: number[], max: number, level: Level): PlannedSet[] =>
  Array.from({ length: Math.max(1, e.plan.length - 2) }, () => ({ reps: e.range[0], kg: startFromMax(max, true, level, list), kind: 'back' as const }))

const patch = (s: SessionLog, i: number, f: (e: ExerciseLog) => ExerciseLog): SessionLog => ({ ...s, exercises: s.exercises.map((e, k) => (k === i ? f(e) : e)) })

/** `max`: did they lift it? `left` is the question of tests from before December 23, 2026, which asked for more reps. */
export type TestAsk = 'felt' | 'left' | 'max'
export const askOf = (t: TestInfo): TestAsk => (t.reps === 1 ? 'max' : 'left')
/** A question to answer right now: how the last lighter set felt, or how the try went. */
export function testQuestion(s: SessionLog): { i: number; ask: TestAsk } | undefined {
  for (let i = 0; i < s.exercises.length; i++) {
    const e = s.exercises[i], t = e.test
    if (!t) continue
    if (t.felt === undefined && e.sets.length === t.at) return { i, ask: 'felt' }
    if (t.left === undefined && e.sets.length > t.at) return { i, ask: askOf(t) }
  }
  return undefined
}
/** Easy goes about 5 to 10% up, Hard about 10% down. Always something they can load, and above the last lighter set. */
export function answerFelt(s: SessionLog, i: number, felt: Rating, loadable: number[]): SessionLog {
  return patch(s, i, (e) => {
    if (!e.test) return e
    const was = e.plan[e.test.at].kg
    const up = Math.max(near(loadable, was * 1.1), nextAbove(loadable, was) ?? was)
    const one = e.test.reps === 1, last = e.plan[e.test.at - 1]?.kg ?? 0
    const kg = one ? (felt === 'easy' ? above(loadable, was, was * 1.05) : felt === 'hard' ? above(loadable, last, was * 0.93) : was) : felt === 'easy' ? up : felt === 'hard' ? near(loadable, was * 0.9) : was
    const back = one ? e.plan[e.test.at + 1]?.kg ?? kg : near(loadable, kg * 0.85)
    return { ...e, target: { ...e.target, kg }, plan: e.plan.map((p, k) => (k === e.test!.at ? { ...p, kg } : k > e.test!.at ? { ...p, kg: back } : p)), test: { ...e.test, felt } }
  })
}
/** Working weight from an estimated max: 70 to 75% on big lifts, 65 to 70% on smaller ones, never above what they can load. */
export function startFromMax(maxKg: number, big: boolean, level: Level, loadable: number[]): number {
  const pct = big ? (level === 'new' ? 0.7 : 0.75) : level === 'new' ? 0.65 : 0.7
  return near(loadable, maxKg * pct)
}
/** How a try went: plenty left, a little left, that was it, or not a clean rep. */
export type TryAnswer = 'easy' | 'more' | 'max' | 'miss'
/** After a try at a max: one more with a bit more weight, or the max is known and the other sets follow from it. */
export function answerTry(s: SessionLog, i: number, a: TryAnswer, c: { loadable: number[]; level: Level }): SessionLog {
  const e = s.exercises[i], t = e?.test, set = t && e.sets[t.at]
  if (!t || !set) return s
  const tries = e.plan.filter((p) => p.kind === 'test').length
  const next = above(c.loadable, set.kg, set.kg * (a === 'easy' ? 1.1 : 1.05))
  if ((a === 'easy' || a === 'more') && tries < MAX_TRIES && next > set.kg + SAME_KG && e.sets.length === t.at + 1) {
    // the rest that already runs was for a lighter set, so it gets longer
    const more = s.clock?.kind === 'rest' ? Math.max(0, TRY_REST - s.clock.total) : 0, c0 = s.clock
    const rested: SessionLog = more && c0 ? { ...s, clock: { ...c0, total: c0.total + more, endsAt: c0.endsAt + more * 1000, ...(c0.pausedLeft !== undefined ? { pausedLeft: c0.pausedLeft + more * 1000 } : {}) } } : s
    return patch(rested, i, (x) => ({ ...x, target: { kg: next, reps: 1 }, plan: [...x.plan.slice(0, t.at + 1), { reps: 1, kg: next, kind: 'test', rir: 0 }, ...x.plan.slice(t.at + 1)], test: { ...t, at: t.at + 1 } }))
  }
  // a missed rep does not count: the heaviest clean one before it does
  const clean = a === 'miss' ? patch(s, i, (x) => ({ ...x, sets: x.sets.map((q, k) => (k === t.at ? { ...q, reps: 0 } : q)), test: { ...t, at: Math.max(0, t.at - 1) } })) : s
  return answerLeft(clean, i, 0, c)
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
      ...(e.test.reps === 1 ? { plan: e.plan.map((p, k) => (k >= e.sets.length && p.kind === 'back' ? { ...p, kg } : p)) } : {}),
      why: `${e.test.reps === 1 ? 'You found your max.' : `Your test set of ${set.reps} clean reps gives an estimated max.`} For sets of ${e.range[0]} to ${e.range[1]} reps we start you at about ${Math.round((kg / max) * 100)}% of it, so there is room to build.`,
    }
  })
}
/** Skipping a step cancels the test, and the sets go back to normal. It comes up again another day. */
export function cancelTest(s: SessionLog, i: number): SessionLog {
  const e = s.exercises[i]
  if (!e?.test || e.test.left !== undefined) return s
  // skipping a second or later try goes back to how the one before it went
  if (e.plan[e.test.at - 1]?.kind === 'test') return patch(s, i, (x) => ({ ...x, plan: x.plan.filter((_, k) => k !== e.test!.at), test: { ...e.test!, at: e.test!.at - 1 } }))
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
    return t ? { kg: estimateMax(t.kg, t.reps, e.test.left), at: date, tested: date, ...(e.test.reps === 1 && t.reps === 1 ? { real: true } : {}) } : prev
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
  if (prev?.kg === undefined || est > prev.kg + 1e-6) return { ...prev, kg: est, at: date, real: undefined }
  if (e.rating === 'hard' && !e.base && !e.lighter && est < prev.kg * 0.95) return { ...prev, kg: (prev.kg + est) / 2, at: date, real: undefined }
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
