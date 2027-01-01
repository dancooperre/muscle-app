import { getExercise } from '../data/exercises'
import { extrasOn, keyOf, sessionKey } from './another'
import { layoutOf } from './blocks'
import { targetAfter, targetFromLog } from './fix'
import { rangeFor } from './program'
import type { Target } from './progress'
import { tickOn } from './rotation'
import { finishSession, isStarted, type ExerciseLog, type SessionLog } from './session'
import type { MaxEst } from './strength'
import { addDays, parseYmd, weekKey, ymd, type ActivityLog } from './week'

/** Every workout someone did, how many count this week, and putting a mistake right afterwards. */

// ---- what counts -----------------------------------------------------------------------------------------
/** A lift they logged always counts as a workout. Anything else counts when they said it was one. */
export const isWorkoutLog = (l: Pick<ActivityLog, 'lift' | 'workout'>): boolean => !!l.lift || l.workout === true
const hasSets = (s: SessionLog) => s.exercises.some((e) => e.sets.length > 0)
type Done = { sessions: Record<string, SessionLog>; logs: readonly ActivityLog[] }
export interface Entry { /** where to open it: a session key, or "log:" and the id */ key: string; date: string; no: number; session?: SessionLog; log?: ActivityLog; /** it counts as a workout */ counts: boolean }
/** Everything they did, newest first. A workout with sets that was never finished is here too, so it can still be counted. */
/** A finished workout counts, unless every set in it was skipped. A day with only cardio or stretches has no sets to log. */
export function entries(s: Done): Entry[] {
  const mains = new Set(Object.values(s.sessions).filter((x) => x.finishedAt && (x.no ?? 1) === 1).map((x) => x.date))
  return [
    ...Object.values(s.sessions).filter((x) => isStarted(x) && (x.finishedAt || hasSets(x))).map((x): Entry => ({ key: keyOf(x), date: x.date, no: x.no ?? 1, session: x, counts: !!x.finishedAt && (hasSets(x) || !x.exercises.length) })),
    // a lift that stands for the planned workout is not counted next to that same workout
    ...s.logs.filter((l) => l.activity || l.lift).map((l, i): Entry => ({ key: `log:${l.id}`, date: l.date, no: 10 + i, log: l, counts: isWorkoutLog(l) && !(l.lift?.counts && mains.has(l.date)) })),
  ].sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : b.no - a.no))
}
/** All workouts of one week: the planned ones, extra ones and the ones they logged themselves. */
export function weekCount(s: Done, key: string): number {
  const end = ymd(addDays(parseYmd(key), 7))
  return entries(s).filter((e) => e.counts && e.date >= key && e.date < end).length
}
/** Days with a workout on them, planned or not. */
export const trainedDays = (s: Done): Set<string> => new Set(entries(s).filter((e) => e.counts).map((e) => e.date))

// ---- putting it right --------------------------------------------------------------------------------------
export interface Book { sessions: Record<string, SessionLog>; logs: ActivityLog[]; progress: Record<string, Target>; maxes: Record<string, MaxEst>; moves: Record<string, string> }

/** The target the newest workout with this exercise leaves behind. */
function targetNow(s: Done, exId: string): Target | undefined {
  const did = [
    ...Object.values(s.sessions).filter((x) => isStarted(x) && !x.deload).flatMap((x) => { const e = x.exercises.find((y) => y.exId === exId && y.sets.length && !y.lighter), t = e && targetAfter(e); return t ? [{ date: x.date, no: x.no ?? 1, t }] : [] }),
    ...s.logs.flatMap((l, i) => { const e = l.lift?.exercises?.find((y) => y.exId === exId), t = e && targetFromLog(exId, e.sets, rangeFor(getExercise(exId))); return t ? [{ date: l.date, no: 10 + i, t }] : [] }),
  ]
  return did.sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : b.no - a.no))[0]?.t
}
/** New targets, only where the change really made a difference. A weight they picked since then stays. */
function retarget(was: Done, now: Done, ids: string[], progress: Record<string, Target>): Record<string, Target> {
  const out = { ...progress }
  for (const id of new Set(ids)) { const a = targetNow(was, id), b = targetNow(now, id); if (b && JSON.stringify(a) !== JSON.stringify(b)) out[id] = b }
  return out
}
/** A max that came from sets that are gone goes back to the one before. */
function unlearn(maxes: Record<string, MaxEst>, was: SessionLog, now?: SessionLog): Record<string, MaxEst> {
  const out = { ...maxes }
  for (const e of was.exercises) {
    const m = out[e.exId]
    if (!e.max || !m || m.at !== was.date || m.kg !== e.max.now || now?.exercises.some((x) => x.exId === e.exId && x.sets.length)) continue
    if (e.max.was === undefined && m.reps === undefined) delete out[e.exId]
    else out[e.exId] = { ...m, kg: e.max.was, real: undefined }
  }
  return out
}
const idsOf = (s?: SessionLog) => s?.exercises.map((e) => e.exId) ?? []

/** Save a changed workout. Nothing given back means it is deleted. */
export function editSession(b: Book, key: string, f: (s: SessionLog) => SessionLog | undefined): Partial<Book> {
  const was = b.sessions[key], now = was && f(was)
  if (!was) return {}
  const sessions = { ...b.sessions }
  delete sessions[key]
  if (now) sessions[keyOf(now)] = now
  return { sessions, progress: retarget(b, { sessions, logs: b.logs }, [...idsOf(was), ...idsOf(now)], b.progress), maxes: unlearn(b.maxes, was, now) }
}
/** The key a workout gets on this day. A day that already has one keeps it, and this becomes an extra one. */
export function keyOn(sessions: Record<string, SessionLog>, s: SessionLog, date: string): string {
  if ((s.no ?? 1) === 1 && !isStarted(sessions[date])) return date
  const used = new Set(extrasOn(sessions, date).filter(isStarted).map((x) => x.no))
  let no = 2
  while (used.has(no)) no++
  return sessionKey(date, no)
}
/** It was on another day. In the same week the planned workout goes with it, so nothing looks missed. */
export function changeDate(b: Book, key: string, date: string): Partial<Book> & { key: string } {
  const s = b.sessions[key]
  if (!s || s.date === date) return { key }
  const to = keyOn(b.sessions, s, date), no = to === date ? undefined : Number(to.split('#')[1])
  const { no: _, ...rest } = s
  const out = editSession(b, key, () => ({ ...rest, date, ...(no ? { no } : {}) }))
  // its estimated max keeps the right day too
  const maxes = { ...b.maxes }
  for (const e of s.exercises) if (e.max && maxes[e.exId]?.at === s.date && maxes[e.exId].kg === e.max.now) maxes[e.exId] = { ...maxes[e.exId], at: date, ...(maxes[e.exId].tested === s.date ? { tested: date } : {}) }
  if ((s.no ?? 1) > 1 || no || weekKey(parseYmd(date)) !== weekKey(parseYmd(s.date))) return { ...out, maxes, key: to }
  const from = Object.keys(b.moves).find((k) => b.moves[k] === s.date) ?? s.date, moves = { ...b.moves }
  if (from === date) delete moves[from]
  else moves[from] = date
  return { ...out, maxes, moves, key: to }
}

const patch = (s: SessionLog, i: number, f: (e: ExerciseLog) => ExerciseLog): SessionLog => ({ ...s, exercises: s.exercises.map((e, k) => (k === i ? f(e) : e)) })
/** They did another exercise than the app wrote down. The sets stay, the plan stays, and nothing learned from the wrong one does. */
export const changeExercise = (s: SessionLog, i: number, exId: string): SessionLog =>
  s.exercises.some((e) => e.exId === exId) ? s : patch(s, i, (e) => ({ exId, range: rangeFor(getExercise(exId)), target: { kg: e.sets[0]?.kg ?? e.target.kg, reps: e.sets[0]?.reps ?? e.target.reps }, plan: e.plan, first: e.first, sets: e.sets, swappedFrom: e.swappedFrom ?? e.exId, ...(e.more ? { more: e.more } : {}) }))
/** They did not do this one after all. */
export const clearExercise = (s: SessionLog, i: number): SessionLog => patch(s, i, ({ next: _n, why: _w, rating: _r, max: _m, ...e }) => ({ ...e, sets: [] }))
export const ADDED_SETS = 3
/** An exercise that was forgotten. It counts for records and targets, and is never judged against a plan. */
export function addExercise(s: SessionLog, exId: string, like: Target | undefined, now: number): SessionLog {
  if (s.exercises.some((e) => e.exId === exId)) return s
  const range = rangeFor(getExercise(exId)), t = { kg: like?.kg ?? 0, reps: like?.reps ?? range[0] }, sets = Array.from({ length: ADDED_SETS }, () => ({ ...t, kind: 'work' as const }))
  const e: ExerciseLog = { exId, range, target: t, plan: sets, first: false, sets: sets.map(() => ({ ...t, at: now })), more: ADDED_SETS }
  if (!s.layout) return { ...s, exercises: [...s.exercises, e] }
  const r = tickOn(s, layoutOf(s, { gear: [], warmupMins: 0, cooldownMins: 0 }), e, { rotate: false })
  return { ...r.session, layout: r.layout }
}
/** They forgot to tap Finish. It ended a little after the last set, not now. */
export function finishLate(s: SessionLog): SessionLog {
  const last = Math.max(s.startedAt, ...s.exercises.flatMap((e) => e.sets.map((x) => x.at)))
  return finishSession({ ...s, pausedAt: undefined }, last + 60_000)
}

/** Add, change or (with no log) delete something they logged by hand. */
export function saveLog(b: Book, id: string, log: Omit<ActivityLog, 'id'> | undefined): Partial<Book> {
  const old = b.logs.find((l) => l.id === id), next = log && { ...log, id }
  const logs = !next ? b.logs.filter((l) => l.id !== id) : old ? b.logs.map((l) => (l.id === id ? next : l)) : [...b.logs, next]
  const ids = [old, next].flatMap((l) => l?.lift?.exercises?.map((e) => e.exId) ?? [])
  return { logs, progress: retarget(b, { sessions: b.sessions, logs }, ids, b.progress) }
}
