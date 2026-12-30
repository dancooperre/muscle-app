import { getExercise } from '../data/exercises'
import { nextTarget, type DoneSet, type NextResult, type Rating, type Target } from './progress'
import type { PlannedExercise, PlannedSet, SetSuggestion } from './program'
import type { TestInfo } from './strength'
import type { Level } from './types'
import type { Layout } from './blocks'
import type { Clock } from './gym'
import type { Crew } from './crew'
import type { StartInfo } from './start'
import type { Sore } from './sore'

export interface SetLog { reps: number; kg: number; at: number; /** logged by the start loop, not confirmed yet */ auto?: boolean }
export interface ExerciseLog {
  exId: string
  range: [number, number]
  /** what we asked for this session */
  target: Target
  plan: PlannedSet[]
  /** true when there was no history, so the weight is an estimate */
  first: boolean
  sets: SetLog[]
  rating?: Rating
  next?: Target
  why?: string
  swappedFrom?: string
  /** the person changed this on the start list, so it is their weight, not our guess */
  edited?: boolean
  /** lifting alone: today is about 5% lighter. This is the real target, which never drops because of it. */
  base?: Target
  /** a "find your strength" test in this exercise */
  test?: TestInfo
  /** they said yes to a heavier weight today. `from` is what to go back to if it does not work out. */
  push?: { from: Target }
  sugg?: SetSuggestion
  /** estimated max before and after this workout */
  max?: { was?: number; now: number }
  /** imported plan: weight left blank, asked at the first set ("normal 10-rep weight") */
  ask?: { reps: number }
  /** came from the person's own plan */
  source?: 'plan'
  /** imported plan ("A or B"): what Swap cycles through, besides the exercise itself */
  alts?: string[]
  /** a lighter day: its rating never changes the saved target */
  lighter?: boolean
  /** the plan's weight needs equipment not ticked: ask once */
  need?: { kg: number; eq: 'kettlebells' | 'dumbbells' }
  /** sets they added while the workout was going. Extra work, so it is never judged. */
  more?: number
  /** the plan's own line for this exercise, so swapping away and back restores its sets, reps and weight */
  home?: HomeLine
}
/** The first, second or third recommended workout of the day. */
/** 'own' is a workout they put together themselves, starting from an empty list */
export type PickId = 'first' | 'second' | 'third' | 'own'
export interface HomeLine { exId: string; range: [number, number]; target: Target; plan: PlannedSet[]; first: boolean; ask?: { reps: number }; lighter?: boolean; need?: { kg: number; eq: 'kettlebells' | 'dumbbells' } }
/** One workout. Saved to the phone after every single set. */
export interface SessionLog {
  date: string
  /** 2 or more for an extra workout on the same day. Missing = the day's own workout. */
  no?: number
  focus: string
  deload: boolean
  startedAt: number
  finishedAt?: number
  exercises: ExerciseLog[]
  /** when the rest timer ends (ms), kept so a reload does not lose it */
  restEndsAt?: number
  /** false = a draft the person edited but has not started yet. Older saved sessions have no value and count as started. */
  started?: boolean
  /** warm-up, workout and cool-down blocks. Older sessions get the default layout. */
  layout?: Layout
  // ---- gym mode (all optional, so sessions saved before gym mode load unchanged)
  /** what they chose to do that day (skipped parts, equipment that was missing). Today only. */
  start?: StartInfo
  gymOn?: boolean
  steps?: Record<string, 'done' | 'skipped'>
  later?: string[]
  hist?: { id: string; act: 'done' | 'skipped' | 'later' }[]
  clock?: Clock
  pausedAt?: number
  pausedMs?: number
  ratingSkipped?: number[]
  /** the start loop is running */
  run?: boolean
  /** a clock ran out while nobody was there: ask "Still going?" */
  away?: boolean
  /** training partners, on this phone only */
  crew?: Crew
  /** they ended the lifting early: these blocks are dropped for today. `at` is how long `hist` was, so Back can undo it. */
  ended?: { rows: string[]; at: number }
  /** already made one set shorter for a bad day */
  trimmed?: boolean
  /** before the start: exercises they unticked, so one tap brings them back */
  off?: ExerciseLog[]
  /** before the start: which recommendation this is. Missing = the first one. */
  pick?: PickId
  /** made from one of their saved workouts (lib/myworkouts.ts). `at` is the version it was made from. */
  saved?: { id: string; at: number }
  /** "Are you sore?" after the workout: the spots they tapped. An empty list is "Not sore". */
  sore?: Sore
}
export const isStarted = (s: SessionLog | undefined): s is SessionLog => !!s && s.started !== false

export const toLog = (p: PlannedExercise, swappedFrom?: string): ExerciseLog => ({
  exId: p.exId, range: p.range, target: p.target, plan: p.sets, first: p.first, sets: [], ...(swappedFrom ? { swappedFrom } : {}),
  ...(p.ask ? { ask: p.ask } : {}), ...(p.source ? { source: p.source } : {}), ...(p.alts?.length ? { alts: p.alts } : {}),
  ...(p.lighter ? { lighter: true } : {}), ...(p.need ? { need: p.need } : {}), ...(p.sugg ? { sugg: p.sugg } : {}),
  ...(p.source === 'plan' ? { home: { exId: p.exId, range: p.range, target: p.target, plan: p.sets, first: p.first, ...(p.ask ? { ask: p.ask } : {}), ...(p.lighter ? { lighter: true } : {}), ...(p.need ? { need: p.need } : {}) } } : {}),
})

export function startSession(date: string, focus: string, planned: PlannedExercise[], deload: boolean, now: number): SessionLog {
  return { date, focus, deload, startedAt: now, exercises: planned.map((p) => toLog(p)) }
}

const setEx = (s: SessionLog, i: number, f: (e: ExerciseLog) => ExerciseLog): SessionLog => ({ ...s, exercises: s.exercises.map((e, k) => (k === i ? f(e) : e)) })

/** Rest in seconds: longer after big lifts. */
export const restSeconds = (exId: string) => (getExercise(exId).big ? 150 : 90)
/** Rest after set `k`: 3 minutes before a try at a max, short after an easy step. */
export function restAfter(e: ExerciseLog, k: number, normal: number): number {
  if (e.plan[k + 1]?.kind === 'test') return Math.max(e.plan[k + 1].reps === 1 ? 180 : 150, normal)
  if (e.plan[k + 1]?.kind === 'ramp' && e.plan[k + 1].reps === 1) return 120
  if (e.plan[k]?.kind === 'ramp') return 60
  return normal
}

export const MAX_REPS = 1000
export const MAX_KG = 1000

export function logSet(s: SessionLog, i: number, set: { reps: number; kg: number }, now: number): SessionLog {
  const ex = s.exercises[i]
  // reject anything that is not a real number (NaN, Infinity) or is out of any sane range
  if (!ex || !Number.isFinite(set.reps) || !Number.isFinite(set.kg) || set.reps < 0.5 || set.reps > MAX_REPS || set.kg < 0 || set.kg > MAX_KG) return s
  const withSet = setEx(s, i, (e) => ({ ...e, sets: [...e.sets, { reps: Math.round(set.reps), kg: set.kg, at: now }], ...(e.test ? {} : { rating: undefined, next: undefined, why: undefined }) }))
  const last = withSet.exercises[i].sets.length >= ex.plan.length
  return { ...withSet, restEndsAt: last ? undefined : now + restAfter(ex, ex.sets.length, restSeconds(ex.exId)) * 1000 }
}

/** The next set of an exercise. When they changed the weight on the last one, that weight stays for the sets after it. */
export function nextSet(e: ExerciseLog): { reps: number; kg: number } | undefined {
  const k = Math.min(e.sets.length, e.plan.length - 1), p = e.plan[k], q = e.plan[k - 1], last = e.sets[k - 1]
  if (!p) return undefined
  return q && last && k === e.sets.length && !e.test && p.kind === q.kind && p.kg === q.kg ? { reps: p.reps, kg: last.kg } : { reps: p.reps, kg: p.kg }
}

export const undoSet = (s: SessionLog, i: number): SessionLog =>
  setEx({ ...s, restEndsAt: undefined }, i, (e) => {
    const sets = e.sets.slice(0, -1)
    // taking back a try at a max: that one is open again, and later ones are gone
    if (e.test?.reps === 1 && e.plan[sets.length]?.kind === 'test') return { ...e, sets, plan: e.plan.filter((p, k) => k <= sets.length || p.kind !== 'test'), rating: undefined, next: undefined, why: undefined, test: { ...e.test, at: sets.length, left: undefined } }
    if (e.test && sets.length > e.test.at) return { ...e, sets } // the test set still stands
    return { ...e, sets, rating: undefined, next: undefined, why: undefined, ...(e.test ? { test: { ...e.test, left: undefined, ...(sets.length < e.test.at ? { felt: undefined } : {}) } } : {}) }
  })

/** The sets the plan asked for, without extra ones they added on the way. */
export const askedSets = (e: ExerciseLog): SetLog[] => (e.more ? e.sets.slice(0, Math.max(1, e.plan.length - e.more)) : e.sets)

export interface RateCtx { loadable: number[]; level: Level }

/** Rate an exercise Easy, Ideal or Hard and work out the next target. Safe to repeat: it always starts from this session's target. */
export function rateExercise(s: SessionLog, i: number, rating: Rating, ctx: RateCtx): { session: SessionLog; result: NextResult } {
  const ex = s.exercises[i]
  // steps before a test and the optional push set are never judged
  const asked = askedSets(ex), counted = asked.filter((_, k) => !['ramp', 'push'].includes(ex.plan[k]?.kind ?? 'work'))
  const base = ex.base
  // a lighter day alone is judged against what was asked that day, and counts for the real weight
  const done: DoneSet[] = (counted.length ? counted : asked).map((x) => ({ reps: x.reps, kg: base ? Math.max(base.kg, x.kg) : x.kg }))
  let result = nextTarget({
    prev: base ? { kg: base.kg, reps: ex.target.reps } : ex.target, sets: done, rating, range: ex.range, region: getExercise(ex.exId).region, loadable: ctx.loadable,
    everySession: ctx.level === 'new', topSetOnly: ctx.level === 'advanced' && ex.plan[0]?.kind === 'top',
  })
  if (ex.push && (rating === 'hard' || done.some((x) => x.reps < ex.target.reps)))
    result = { target: ex.push.from, change: 'same', why: 'That jump was a bit much today, and that is fine. We go back to your set weight and try again in 2 weeks.' }
  return { session: setEx(s, i, (e) => ({ ...e, rating, next: result.target, why: result.why })), result }
}

/** Swap before any set is logged. */
export function swapExercise(s: SessionLog, i: number, planned: PlannedExercise): SessionLog {
  const ex = s.exercises[i]
  if (!ex || ex.sets.length > 0) return s
  return setEx(s, i, (e) => {
    const home = e.home
    // back to the exercise the plan named: its own sets, reps and weight come back
    if (home && planned.exId === home.exId) {
      return { ...toLog({ exId: home.exId, range: home.range, sets: home.plan, target: home.target, first: home.first, source: 'plan', ...(home.ask ? { ask: home.ask } : {}), ...(home.lighter ? { lighter: true } : {}), ...(home.need ? { need: home.need } : {}), ...(e.alts ? { alts: e.alts } : {}) }), home }
    }
    const base = toLog({ ...planned, source: undefined, ...(e.alts ? { alts: e.alts } : {}) }, e.swappedFrom ?? e.exId)
    return home ? { ...base, home } : base
  })
}

export const finishSession = (s: SessionLog, now: number): SessionLog => ({ ...s, finishedAt: now, restEndsAt: undefined, run: undefined, away: undefined })
export const isExerciseDone = (e: ExerciseLog) => e.sets.length >= e.plan.length
export const sessionProgress = (s: SessionLog) => ({ sets: s.exercises.reduce((n, e) => n + e.sets.length, 0), planned: s.exercises.reduce((n, e) => n + e.plan.length, 0) })

/** Totals for the finish summary. Volume = sum of reps × weight, in kg. */
export function sessionStats(s: SessionLog, now = Date.now()): { sets: number; volumeKg: number; minutes: number; raised: number } {
  const sets = s.exercises.flatMap((e) => e.sets)
  const end = s.finishedAt ?? now
  return {
    sets: sets.length,
    volumeKg: Math.round(sets.reduce((n, x) => n + x.reps * x.kg, 0)),
    minutes: Math.max(1, Math.round((end - s.startedAt - (s.pausedMs ?? 0) - (s.pausedAt && !s.finishedAt ? now - s.pausedAt : 0)) / 60000)),
    raised: s.exercises.filter((e) => e.next?.offer).length,
  }
}
