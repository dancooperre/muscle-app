import { EXERCISES, getExercise, isHold, type Exercise } from '../data/exercises'
import { MAIN_LIFTS } from '../data/mainlifts'
import type { Target } from './progress'
import { estimateMax, type MaxEst } from './strength'
import { monthsAfter } from './milestones'
import { ymd } from './week'

/** A best set someone typed in themselves, outside a workout, with the day they did it. It counts for records and charts, never as a workout. */
export interface TypedMax { id: string; date: string; exId: string; kg: number; reps: number; /** the estimate before this one, to go back to when it is deleted */ was?: MaxEst; /** the working weight it set, and the one before it */ next?: Target; from?: Target }

const DATE = /^\d{4}-\d{2}-\d{2}$/
/** A real day that has already come. Nothing is ever saved for a day in the future. */
export const okDay = (date: string, today = ymd(new Date())): boolean => DATE.test(date) && date >= '2000-01-01' && date <= today && !Number.isNaN(Date.parse(date)) && new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date

/** Exercises a typed best was once allowed for. Older ones stay saved. */
export const canMax = (e: Exercise): boolean => !isHold(e) && e.equipment !== 'bands'
export const repsOnly = (e: Pick<Exercise, 'equipment'>): boolean => e.equipment === 'bodyweight' || e.equipment === 'pullup'
/** Only the main lifts have a max. Pull-ups and chin-ups keep the most clean reps instead. */
export const MAX_LIFTS: Exercise[] = [...MAIN_LIFTS, 'pull-up', 'chin-up'].map(getExercise)
export const hasMax = (m: MaxEst | undefined): m is MaxEst => !!m && (m.kg !== undefined || m.reps !== undefined)
/** The next lift in the list with no max, after this one. Nothing after the last. */
export const nextEmpty = (maxes: Record<string, MaxEst>, after: string): string | undefined => MAX_LIFTS.slice(MAX_LIFTS.findIndex((e) => e.id === after) + 1).find((e) => !hasMax(maxes[e.id]))?.id
/** Share of a max for sets of these many reps, to show what a max is for. */
export const TABLE = [1, 3, 5, 8, 10]

/** What a typed set does to the estimated max. The newest one counts, also when it is lower: they know what they can lift now. */
export function learnTyped(prev: MaxEst | undefined, t: TypedMax): MaxEst | undefined {
  if (prev && t.date < prev.at) return prev
  const real = t.reps === 1 ? { real: true } : { real: undefined }
  return repsOnly(getExercise(t.exId)) && t.kg <= 0 ? { ...prev, reps: Math.max(t.reps, prev?.reps ?? 0), at: t.date, tested: t.date } : { ...prev, kg: estimateMax(t.kg, t.reps), at: t.date, tested: t.date, ...real }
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

const sameT = (a?: Target, b?: Target) => a?.kg === b?.kg && a?.reps === b?.reps
/** The working weight goes back too, unless they have trained on since. */
export function dropTarget(list: readonly TypedMax[], progress: Record<string, Target>, id: string): { typedMax: TypedMax[]; progress: Record<string, Target> } {
  const t = list.find((x) => x.id === id), rest = [...list]
  if (!t?.next) return { typedMax: rest, progress }
  const back = { ...progress }
  if (sameT(back[t.exId], t.next)) { if (t.from) back[t.exId] = t.from; else delete back[t.exId] }
  return { typedMax: rest.map((x) => (x.exId === t.exId && x.id !== id && x.next && sameT(x.from, t.next) ? { ...x, from: t.from } : x)), progress: back }
}

export const MAX_EVERY = 6 // months
/** Half a year since they last looked at their maxes: time to offer it. `quiet` is when they last said not now. */
export function maxDue(c: { start?: string; maxes: Record<string, MaxEst>; typed: readonly TypedMax[]; quiet?: string; today: string }): boolean {
  const last = [c.start, ...Object.values(c.maxes).map((m) => m.tested), ...c.typed.map((t) => t.date)].filter((x): x is string => !!x).sort().pop()
  return !!last && monthsAfter(last, MAX_EVERY) <= c.today && !(c.quiet && monthsAfter(c.quiet, 1) > c.today)
}

const okMax = (m: unknown): m is MaxEst => { const x = m as MaxEst | null | undefined; return !!x && typeof x === 'object' && okDay(x.at) && [x.kg, x.reps].every((n) => n === undefined || (Number.isFinite(n) && n >= 0 && n <= 1000)) && (x.tested === undefined || okDay(x.tested)) }
const okTarget = (t: unknown): t is Target => { const x = t as Target | null | undefined; return !!x && typeof x === 'object' && [x.kg, x.reps].every((n) => Number.isFinite(n) && n >= 0 && n <= 1000) }
export const cleanTyped = (v: unknown): TypedMax[] => (Array.isArray(v) ? v : []).filter((x): x is TypedMax => typeof x === 'object' && x !== null && typeof x.id === 'string' && okDay(x.date) && EXERCISES.some((e) => e.id === x.exId && canMax(e))
  && Number.isFinite(x.kg) && x.kg >= 0 && x.kg <= 600 && Number.isInteger(x.reps) && x.reps >= 1 && x.reps <= 100).map(({ id, date, exId, kg, reps, was, next, from }) => ({ id: id.slice(0, 40), date, exId, kg, reps, ...(okMax(was) ? { was } : {}), ...(okTarget(next) ? { next } : {}), ...(okTarget(from) ? { from } : {}) })).slice(-500)
