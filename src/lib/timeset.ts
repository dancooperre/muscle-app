import { addDays, parseYmd, weekKey, ymd } from './week'

/** Minutes for each part of a workout. */
export interface Times { warmup: number; workout: number; cooldown: number }
export const DEFAULT_TIMES: Times = { warmup: 10, workout: 45, cooldown: 5 }
export const totalOf = (t: Times) => t.warmup + t.workout + t.cooldown

/** Fill in the split from a total, e.g. for people who answered the old "session length" question. */
export function splitTotal(total: number): Times {
  const t = Math.min(240, Math.max(15, Math.round(total || 60)))
  const warmup = t >= 60 ? 10 : t >= 40 ? 8 : 5
  const cooldown = 5
  return { warmup, workout: Math.max(10, t - warmup - cooldown), cooldown }
}

export interface TimeProfile { warmupMins?: number; workoutMins?: number; cooldownMins?: number; sessionMins?: number }
export function defaultTimes(p: TimeProfile): Times {
  if (p.workoutMins !== undefined && p.warmupMins !== undefined && p.cooldownMins !== undefined) return { warmup: p.warmupMins, workout: p.workoutMins, cooldown: p.cooldownMins }
  return p.sessionMins ? splitTotal(p.sessionMins) : DEFAULT_TIMES
}

/** A temporary change of times. `until` is the last day it applies. */
export interface TimeOverride { times: Times; from: string; until: string; kind: 'week' | 'until'; label?: string }

export type OverrideState = 'none' | 'upcoming' | 'active' | 'ended'
export function overrideState(o: TimeOverride | undefined, today: string): OverrideState {
  if (!o) return 'none'
  if (today < o.from) return 'upcoming'
  return today <= o.until ? 'active' : 'ended'
}

/** The times to use today. Once a change has ended, the default applies again unless the person chose to keep it. */
export function activeTimes(p: TimeProfile, o: TimeOverride | undefined, today: string): Times {
  return overrideState(o, today) === 'active' ? o!.times : defaultTimes(p)
}

/** "This week only": from today to Sunday. */
export function thisWeekOverride(times: Times, today: Date): TimeOverride {
  const sunday = ymd(addDays(parseYmd(weekKey(today)), 6))
  return { times, from: ymd(today), until: sunday, kind: 'week', label: 'This week' }
}
/** Until a chosen date (inclusive). Returns undefined for a date in the past. */
export function untilOverride(times: Times, today: Date, until: string): TimeOverride | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(until) || until < ymd(today)) return undefined
  return { times, from: ymd(today), until, kind: 'until' }
}
/** The Sunday check-in sets next week's times (Monday to Sunday). */
export function nextWeekOverride(times: Times, today: Date): TimeOverride {
  const monday = addDays(parseYmd(weekKey(today)), 7)
  return { times, from: ymd(monday), until: ymd(addDays(monday, 6)), kind: 'week', label: 'Next week' }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const shortDate = (s: string) => { const d = parseYmd(s); return `${MONTHS[d.getMonth()]} ${d.getDate()}` }

/** "Busy week times until Jan 4" */
export function describeOverride(o: TimeOverride): string {
  return `${o.label && o.label !== 'This week' && o.label !== 'Next week' ? o.label : 'Busy week'} times until ${shortDate(o.until)}`
}

/** Sanity limits for typed minutes. */
export const clampMins = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number.isFinite(n) ? n : min)))
export function cleanTimes(t: Times): Times {
  return { warmup: clampMins(t.warmup, 0, 30), workout: clampMins(t.workout, 10, 150), cooldown: clampMins(t.cooldown, 0, 20) }
}
