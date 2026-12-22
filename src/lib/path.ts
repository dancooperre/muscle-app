import { QUIET_DAYS } from './coach'
import { healthyRange } from './plans'
import { nextTarget, type Rating, type Target } from './progress'
import { weekAvg, weekTrend, type Daily } from './trend'
import type { Goal, Profile } from './types'
import { AIM } from './weekcheck'
import { addDays, parseYmd, ymd } from './week'

/**
 * The projected path (Dan, December 22, 2026). Body weight: a line that climbs at the pace of the goal. Every Sunday it is looked at
 * once: someone ahead gets a new path from where they are now, someone behind keeps the old one and gets the offers of weekcheck.ts.
 * It never goes back. The pace itself never goes over the safe range of the goal, however fast somebody is.
 */
export interface Path { goal: Goal; date: string; kg: number }
type P = Pick<Profile, 'age' | 'goal' | 'weightKg' | 'heightCm'>
const plus = (date: string, n: number) => ymd(addDays(parseYmd(date), n))
const weeks = (a: string, b: string) => (parseYmd(b).getTime() - parseYmd(a).getTime()) / (7 * 86_400_000)

/** Percent of body weight a week: the middle of the target range. No path for the same weight, and none under 18, where weight is never a goal. */
export const paceOf = (p: Pick<P, 'age' | 'goal'>): number | undefined => (p.age < 18 || p.goal === 'same' ? undefined : (AIM[p.goal].min + AIM[p.goal].max) / 2)
const up = (goal: Goal) => (goal === 'cut' ? -1 : 1)
const grow = (p: P, kg: number, wks: number): number => {
  const out = kg * (1 + (paceOf(p) ?? 0) / 100) ** Math.max(0, wks)
  // losing never aims below what is healthy for their height
  return p.goal === 'cut' ? Math.max(out, Math.min(kg, healthyRange(p.heightCm)[0])) : out
}
/** Where the path is on a day. */
export const pathAt = (path: Path, p: P, date: string): number => grow(p, path.kg, weeks(path.date, date))

/** Further behind than this many weeks and the path waits, so it never runs out of sight. */
export const WAIT_WEEKS = 4
export interface PathCtx { p: P; weights: Daily; today: string; /** when this plan started */ since?: string; /** eating at maintenance on purpose until this day */ maintUntil?: string }
/** The path from the start of the plan, for someone who has none yet. */
export function firstPath({ p, weights, today, since }: PathCtx): Path | undefined {
  if (paceOf(p) === undefined) return undefined
  const from = since && since < today ? since : today
  const day = Object.keys(weights).filter((d) => d >= from && d <= today).sort()[0]
  return day ? { goal: p.goal, date: day, kg: weekAvg(weights, day)!.kg } : { goal: p.goal, date: from, kg: weekAvg(weights, from)?.kg ?? p.weightKg }
}
/** The path after the Sunday check. It only ever moves the way the goal goes. */
export function sundayPath(old: Path | undefined, c: PathCtx): Path | undefined {
  const { p, weights, today } = c
  if (paceOf(p) === undefined) return undefined
  const path = old && old.goal === p.goal && old.date <= today ? old : firstPath(c)!
  if (c.maintUntil && today <= c.maintUntil) return { ...path, date: today } // a planned break: it waits
  const t = weekTrend(weights, today)
  // a jump of more than 2% in a week is a typing mistake or water, not progress
  if (t.now === undefined || t.rough || Math.abs(t.rate ?? 0) > 2) return path
  const s = up(p.goal), at = pathAt(path, p, today)
  if (s * (t.now - at) > 0) return { goal: p.goal, date: today, kg: t.now }
  const gap = Math.abs(at - t.now) / t.now * 100
  return gap > Math.abs(paceOf(p)!) * WAIT_WEEKS ? { ...path, date: today } : path
}

export type Place = 'ahead' | 'on' | 'behind'
/** Ahead, on or behind the path, from the average of this week. Half a percent of body weight is only water. */
export function placeOn(path: Path, p: P, weights: Daily, today: string): Place | undefined {
  const now = weekAvg(weights, today)?.kg
  if (now === undefined) return undefined
  const d = (up(p.goal) * (now - pathAt(path, p, today))) / now
  return d > 0.005 ? 'ahead' : d < -0.005 ? 'behind' : 'on'
}
/** Weekly points for the chart, from where the path starts to `n` weeks from now. */
export function pathPoints(path: Path, p: P, from: string, today: string, n: number): { date: string; kg: number }[] {
  const out: { date: string; kg: number }[] = [], end = plus(today, n * 7)
  for (let d = path.date > from ? path.date : from; d <= end; d = plus(d, 7)) out.push({ date: d, kg: pathAt(path, p, d) })
  return out
}
/** The next round number their way, and about when, at the pace of the plan from where they are now. */
export function nextMark(p: P, now: number, today: string, stepKg: number): { kg: number; date: string } | undefined {
  const pace = paceOf(p)
  if (pace === undefined || now <= 0) return undefined
  const s = up(p.goal), k = now / stepKg
  // at least a fifth of a step away, or it says nothing
  const kg = (s > 0 ? Math.ceil(k + 0.2) : Math.floor(k - 0.2)) * stepKg
  if (s < 0 && kg < healthyRange(p.heightCm)[0]) return undefined
  return { kg, date: plus(today, Math.ceil((Math.log(kg / now) / Math.log(1 + pace / 100)) * 7)) }
}

// ---- lifts: the steps their own weights allow -------------------------------------------------------
export interface LiftPathArgs { target: Target; range: [number, number]; region: 'upper' | 'lower' | 'core'; loadable: number[]; /** times a week they do it */ perWeek: number; today: string; /** the last time it went up */ last?: string; rating?: Rating; weeks?: number }
/** The next heavier weights and the earliest day for each, when every set goes well. It uses the same rules as the workouts: reps first, then weight, at most once in 2 weeks. */
export function liftPath(a: LiftPathArgs): { kg: number; date: string }[] {
  const out: { kg: number; date: string }[] = [], gap = 7 / Math.min(3, Math.max(1, a.perWeek))
  let t = a.target, last = a.last
  // after a hard workout the weight stays for a while
  for (let day = a.rating === 'hard' ? QUIET_DAYS : gap; day <= (a.weeks ?? 12) * 7; day += gap) {
    const date = plus(a.today, Math.round(day))
    if (t.offer && (!last || date >= plus(last, QUIET_DAYS))) { t = { ...t.offer }; last = date; out.push({ kg: t.kg, date }) }
    t = nextTarget({ prev: t, sets: [{ kg: t.kg, reps: t.reps }], rating: 'ideal', range: a.range, region: a.region, loadable: a.loadable }).target
  }
  return out
}

export function cleanPath(v: unknown): Path | undefined {
  const x = v as Path | null | undefined
  return !!x && typeof x === 'object' && typeof x.goal === 'string' && x.goal in AIM && /^\d{4}-\d{2}-\d{2}$/.test(x.date) && Number.isFinite(x.kg) && x.kg >= 20 && x.kg <= 400 ? { goal: x.goal, date: x.date, kg: x.kg } : undefined
}
