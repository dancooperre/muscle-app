import { getExercise, isHold } from '../data/exercises'
import { isMain } from '../data/mainlifts'
import type { SessionLog } from './session'
import { estimateMax } from './strength'
import type { ActivityLog } from './week'
import { addDays, parseYmd, ymd } from './week'

export interface Best { date: string; /** heaviest set */ kg: number; reps: number; /** estimated max from the day's best set, 0 for bodyweight moves */ max: number }
/** Every day each exercise was done, oldest first, with that day's best set. Test ramps and sets nobody confirmed are left out. */
export function liftHistory(sessions: Record<string, SessionLog>, logs: ActivityLog[] = [], typed: readonly { exId: string; date: string; kg: number; reps: number }[] = []): Record<string, Best[]> {
  const out: Record<string, Best[]> = {}
  const add = (exId: string, date: string, sets: { reps: number; kg: number }[]) => {
    if (!sets.length) return
    const top = sets.reduce((a, b) => (b.kg > a.kg || (b.kg === a.kg && b.reps > a.reps) ? b : a))
    // more than 15 reps says little about a max
    const max = Math.max(0, ...sets.filter((x) => x.kg > 0 && x.reps <= 15).map((x) => estimateMax(x.kg, x.reps)))
    const list = (out[exId] ??= []), same = list.find((x) => x.date === date)
    if (!same) list.push({ date, kg: top.kg, reps: top.reps, max })
    else if (max > same.max || top.kg > same.kg) Object.assign(same, { kg: Math.max(top.kg, same.kg), reps: top.kg >= same.kg ? top.reps : same.reps, max: Math.max(max, same.max) })
  }
  for (const s of Object.values(sessions)) {
    if (s.started === false) continue
    for (const e of s.exercises) add(e.exId, s.date, e.sets.filter((x, k) => x.reps > 0 && e.plan[k]?.kind !== 'ramp' && !(x.auto && !e.rating)))
  }
  for (const l of logs) for (const e of l.lift?.exercises ?? []) add(e.exId, l.date, e.sets.filter((x) => x.reps > 0))
  for (const t of typed) add(t.exId, t.date, [{ reps: t.reps, kg: t.kg }])
  for (const list of Object.values(out)) list.sort((a, b) => (a.date < b.date ? -1 : 1))
  return out
}

export interface Record1 { exId: string; best: Best; times: number; last: string }
/** Personal records, lifts with a weight first, then the most trained. Heavier wins, then more reps. */
export function personalRecords(h: Record<string, Best[]>): Record1[] {
  return Object.entries(h).map(([exId, list]) => ({
    exId, times: list.length, last: list[list.length - 1].date,
    best: list.reduce((a, b) => (b.kg > a.kg || (b.kg === a.kg && b.reps > a.reps) ? b : a)),
  })).sort((a, b) => Number(b.best.max > 0) - Number(a.best.max > 0) || b.times - a.times || (a.last < b.last ? 1 : -1))
}

/** What a strength chart shows: the max for main lifts, the heaviest weight for other lifts, best reps or seconds for the rest. */
export function chartKind(exId: string, list: Best[]): 'max' | 'kg' | 'reps' | 'sec' {
  if (list.some((x) => x.max > 0)) return isMain(getExercise(exId)) ? 'max' : 'kg'
  return isHold(getExercise(exId)) ? 'sec' : 'reps'
}

export type LiftTrend = 'up' | 'same' | 'down'
/** Are the big lifts going up? The best of the last days against the same number of days before that. Light days are left out. */
export function bigLiftTrend(sessions: Record<string, SessionLog>, date: string, days = 14): LiftTrend | undefined {
  const real = Object.fromEntries(Object.entries(sessions).filter(([, s]) => !s.deload).map(([k, s]) => [k, { ...s, exercises: s.exercises.filter((e) => !e.base && !e.lighter) }]))
  const mid = ymd(addDays(parseYmd(date), -days)), from = ymd(addDays(parseYmd(date), -2 * days))
  const diffs: number[] = []
  for (const [exId, list] of Object.entries(liftHistory(real))) {
    if (!getExercise(exId).big) continue
    const best = (l: Best[]) => Math.max(0, ...l.map((x) => x.max))
    const now = best(list.filter((x) => x.date > mid && x.date <= date)), was = best(list.filter((x) => x.date > from && x.date <= mid))
    if (now && was) diffs.push(now / was - 1)
  }
  if (!diffs.length) return undefined
  const d = diffs.reduce((a, b) => a + b, 0) / diffs.length
  return d > 0.01 ? 'up' : d < -0.025 ? 'down' : 'same'
}
