import type { ActivityLog } from './week'
import { askedSets, rateExercise, type ExerciseLog, type RateCtx, type SessionLog, type SetLog } from './session'
import type { Target } from './progress'
import { hasExercise } from '../data/exercises'
import { answerLeft } from './strength'

/**
 * Fixing a workout after it is done. The plan (what was asked) is never touched: only what was
 * really done changes, and the next target is worked out again from that.
 */
export type SetFix = { set: number; reps?: number; kg?: number } | { add: true } | { remove: number }

const okReps = (n: number) => Number.isFinite(n) && n >= 1 && n <= 1000
const okKg = (n: number) => Number.isFinite(n) && n >= 0 && n <= 1000

function fixSets(sets: SetLog[], e: ExerciseLog, f: SetFix, now: number): SetLog[] {
  if ('add' in f) {
    const like = sets[sets.length - 1] ?? { reps: e.plan[0]?.reps ?? 8, kg: e.plan[0]?.kg ?? 0 }
    return sets.length >= 20 ? sets : [...sets, { reps: like.reps, kg: like.kg, at: now }]
  }
  if ('remove' in f) return sets.filter((_, k) => k !== f.remove)
  return sets.map((x, k) => (k !== f.set ? x : { ...x, auto: undefined, ...(f.reps !== undefined && okReps(f.reps) ? { reps: Math.round(f.reps) } : {}), ...(f.kg !== undefined && okKg(f.kg) ? { kg: f.kg } : {}) }))
}

/** The target to carry on from: the rated result, or what was really used when it was not rated. */
export function targetAfter(e: ExerciseLog): Target | undefined {
  if (e.lighter || !e.sets.length) return undefined
  if (e.next) return e.next
  if (e.test) return e.test.was
  if (e.base) return e.base
  // a heavier weight only counts once they rated it, or logged it by hand
  if (e.push && askedSets(e).some((x) => x.auto || x.reps < e.target.reps)) return e.push.from
  return { kg: e.sets[0].kg, reps: e.target.reps }
}

export function fixWorkout(s: SessionLog, i: number, f: SetFix, ctx: RateCtx, now: number): SessionLog {
  const e = s.exercises[i]
  if (!e) return s
  const sets = fixSets(e.sets, e, f, now)
  const next: SessionLog = { ...s, exercises: s.exercises.map((x, k) => (k === i ? { ...x, sets, next: undefined, why: undefined } : x)) }
  if (e.test) return e.test.left !== undefined ? answerLeft(next, i, e.test.left, ctx) : next
  return e.rating && sets.length ? rateExercise(next, i, e.rating, ctx).session : next
}

/** True when no later workout has this exercise, so a fix here should change the next target. */
export const isLatest = (sessions: Record<string, SessionLog>, date: string, exId: string): boolean =>
  !Object.values(sessions).some((o) => o.date > date && o.started !== false && o.exercises.some((e) => e.exId === exId && e.sets.length > 0))

/** The weights to remember when a workout ends without a rating: the ones really used. */
export function unratedTargets(s: SessionLog): Record<string, Target> {
  if (s.deload) return {}
  return Object.fromEntries(s.exercises.filter((e) => !e.rating && e.sets.length > 0 && !e.lighter).map((e) => [e.exId, targetAfter(e)!]))
}

// ---- lifts typed in by hand ----------------------------------------------------------------------
/** Hand-logged lifts look like finished workouts to anything that reads history. */
export function withLiftLogs(sessions: Record<string, SessionLog>, logs: ActivityLog[]): Record<string, SessionLog> {
  const extra = logs.filter((l) => l.lift?.exercises?.length)
  if (!extra.length) return sessions
  const out = { ...sessions }
  for (const l of extra) {
    out[`${l.date}#${l.id}`] = {
      date: l.date, focus: l.lift!.what, deload: false, startedAt: 0, finishedAt: 1,
      exercises: l.lift!.exercises!.map((x) => ({ exId: x.exId, range: [8, 12], target: { kg: x.sets[0]?.kg ?? 0, reps: x.sets[0]?.reps ?? 8 }, plan: [], first: false, sets: x.sets.map((k) => ({ ...k, at: 0 })) })),
    }
  }
  return out
}
/** The next target after a hand-logged lift: the heaviest weight used, inside the exercise's rep range. */
export function targetFromLog(exId: string, sets: { reps: number; kg: number }[], range: [number, number]): Target | undefined {
  if (!sets.length || !hasExercise(exId)) return undefined
  const top = sets.reduce((a, b) => (b.kg > a.kg ? b : a))
  return { kg: top.kg, reps: Math.min(range[1], Math.max(range[0], top.reps)) }
}
