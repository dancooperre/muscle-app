import { EXERCISES, getExercise, isHold, type Exercise } from '../data/exercises'
import { estimateMax, type MaxEst } from './strength'
import { monthsAfter } from './milestones'
import { ymd } from './week'

/** A best set someone typed in themselves, outside a workout, with the day they did it. It counts for records and charts, never as a workout. */
export interface TypedMax { id: string; date: string; exId: string; kg: number; reps: number; /** the estimate before this one, to go back to when it is deleted */ was?: MaxEst }

const DATE = /^\d{4}-\d{2}-\d{2}$/
/** A real day that has already come. Nothing is ever saved for a day in the future. */
export const okDay = (date: string, today = ymd(new Date())): boolean => DATE.test(date) && date >= '2000-01-01' && date <= today && !Number.isNaN(Date.parse(date)) && new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date

/** Lifts that can have a max: a weight, or the most clean reps for moves with body weight. Holds and bands have none. */
export const canMax = (e: Exercise): boolean => !isHold(e) && e.equipment !== 'bands'
export const repsOnly = (e: Pick<Exercise, 'equipment'>): boolean => e.equipment === 'bodyweight' || e.equipment === 'pullup'
/** Big lifts first, then by name. */
export const MAX_LIFTS = EXERCISES.filter(canMax).sort((a, b) => Number(b.big) - Number(a.big) || Number(repsOnly(a)) - Number(repsOnly(b)) || a.name.localeCompare(b.name))
/** People who should not try a single heavy rep type a set of 5 or more. */
export const GENTLE_REPS = 5

/** What a typed set does to the estimated max. The newest one counts, also when it is lower: they know what they can lift now. */
export function learnTyped(prev: MaxEst | undefined, t: TypedMax): MaxEst | undefined {
  if (prev && t.date < prev.at) return prev
  return repsOnly(getExercise(t.exId)) && t.kg <= 0 ? { ...prev, reps: Math.max(t.reps, prev?.reps ?? 0), at: t.date, tested: t.date } : { ...prev, kg: estimateMax(t.kg, t.reps), at: t.date, tested: t.date }
}

const same = (a?: MaxEst, b?: MaxEst) => a?.kg === b?.kg && a?.reps === b?.reps && a?.at === b?.at
/** Delete a typed set. A typing mistake must not keep steering their weights, so the estimate it made goes back to the one before. */
export function dropTyped(list: readonly TypedMax[], maxes: Record<string, MaxEst>, id: string): { typedMax: TypedMax[]; maxes: Record<string, MaxEst> } {
  const t = list.find((x) => x.id === id)
  if (!t) return { typedMax: [...list], maxes }
  const made = learnTyped(t.was, t), back = { ...maxes }
  if (!same(made, t.was) && same(maxes[t.exId], made)) { if (t.was) back[t.exId] = t.was; else delete back[t.exId] }
  return { typedMax: list.filter((x) => x.id !== id).map((x) => (x.exId === t.exId && x.was && same(x.was, made) ? { ...x, was: t.was } : x)), maxes: back }
}

export const MAX_EVERY = 6 // months
/** Half a year since they last looked at their maxes: time to offer it. `quiet` is when they last said not now. */
export function maxDue(c: { start?: string; maxes: Record<string, MaxEst>; typed: readonly TypedMax[]; quiet?: string; today: string }): boolean {
  const last = [c.start, ...Object.values(c.maxes).map((m) => m.tested), ...c.typed.map((t) => t.date)].filter((x): x is string => !!x).sort().pop()
  return !!last && monthsAfter(last, MAX_EVERY) <= c.today && !(c.quiet && monthsAfter(c.quiet, 1) > c.today)
}

const okMax = (m: unknown): m is MaxEst => { const x = m as MaxEst | null | undefined; return !!x && typeof x === 'object' && okDay(x.at) && [x.kg, x.reps].every((n) => n === undefined || (Number.isFinite(n) && n >= 0 && n <= 1000)) && (x.tested === undefined || okDay(x.tested)) }
export const cleanTyped = (v: unknown): TypedMax[] => (Array.isArray(v) ? v : []).filter((x): x is TypedMax => typeof x === 'object' && x !== null && typeof x.id === 'string' && okDay(x.date) && MAX_LIFTS.some((e) => e.id === x.exId)
  && Number.isFinite(x.kg) && x.kg >= 0 && x.kg <= 600 && Number.isInteger(x.reps) && x.reps >= 1 && x.reps <= 100).map(({ id, date, exId, kg, reps, was }) => ({ id: id.slice(0, 40), date, exId, kg, reps, ...(okMax(was) ? { was } : {}) })).slice(-500)
