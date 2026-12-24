import { gainBadges } from './gains'
import { holidayBadges } from './holidaybadges'
import { getExercise } from '../data/exercises'
import { liftHistory, type Best } from './records'
import type { SessionLog } from './session'
import { addDays, parseYmd, weekdayIndex, ymd, type ActivityLog } from './week'

/**
 * Badges. Workouts are counted as a total, which can never be lost, and at most one a day, so nobody is pushed to train more.
 * Body weight is never a milestone. Both ladders are worked out by a rule, so there is always a next one.
 */
export type Size = 'small' | 'medium' | 'big'
export interface Badge { id: string; kind: 'workouts' | 'time' | 'best' | 'gain' | 'steady' | 'holiday'; name: string; text: string; size: Size; date: string }

// ---- the two ladders ----------------------------------------------------------------------------
const FIRST = [1, 10, 25, 50, 100, 250, 500, 750, 1000]
/** The landmark after `n` workouts: the list, then every 500, and every 1,000 from 5,000 on. */
export function nextCount(n: number): number {
  const step = n < 5000 ? 500 : 1000
  return FIRST.find((x) => x > n) ?? (Math.floor(n / step) + 1) * step
}
export const countsUpTo = (n: number): number[] => { const out: number[] = []; for (let x = nextCount(0); x <= n; x = nextCount(x)) out.push(x); return out }
export const countSize = (n: number): Size => (n === 100 || n === 500 || (n >= 1000 && n % 1000 === 0) ? 'big' : n >= 250 || n === 50 ? 'medium' : 'small')

/** Time badges: 1 month, 6 months, then every year. `need` workouts make it count: a year off is not counted, and takes nothing away. */
export interface Mark { months: number; need: number }
export const YEAR_NEEDS = 12
export const mark = (k: number): Mark => (k === 0 ? { months: 1, need: 1 } : k === 1 ? { months: 6, need: 6 } : { months: (k - 1) * 12, need: YEAR_NEEDS })
export const yearSize = (y: number): Size => (y === 1 || y % 5 === 0 ? 'big' : y === 3 ? 'medium' : 'small')
export const markSize = (m: Mark): Size => (m.months < 12 ? (m.months === 6 ? 'medium' : 'small') : yearSize(m.months / 12))

/** The same day some months later, or the last day of a shorter month. */
export function monthsAfter(date: string, n: number): string {
  const d = parseYmd(date), out = new Date(d.getFullYear(), d.getMonth() + n, 1), last = new Date(out.getFullYear(), out.getMonth() + 1, 0).getDate()
  out.setDate(Math.min(d.getDate(), last))
  return ymd(out)
}

const ORD = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
const WORDS = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth']
export const ordinal = (n: number): string => WORDS[n] ?? ORD(n)
const METAL: Record<number, string> = { 3: 'Bronze', 5: 'Silver', 10: 'Gold', 15: 'Platinum', 20: 'Legend' }
export const countText = (n: number): string => n === 1 ? 'You started. That is the hardest one.' : n === 10 ? 'Ten times you showed up.' : n === 25 ? 'This is becoming a habit.' : n === 50 ? 'Fifty workouts. Look at your strength charts.'
  : n === 100 ? 'One hundred workouts. That is a lot of showing up.' : n === 1000 ? 'One thousand workouts. This is who you are now.' : `${n.toLocaleString('en-US')} workouts, one at a time.`
export const countName = (n: number) => (n === 1 ? 'First workout' : `${n.toLocaleString('en-US')} workouts`)
export const timeName = (m: Mark) => (m.months === 1 ? '1 month' : m.months < 12 ? `${m.months} months` : m.months === 12 ? '1 year' : `${m.months / 12} years`)
export const timeText = (m: Mark) => (m.months === 1 ? 'One month in. You are building something.' : m.months < 12 ? 'Half a year of training. See how far you came.' : `Congrats, you made it to the end of your ${ordinal(m.months / 12)} year.${METAL[m.months / 12] ? ` This is the ${METAL[m.months / 12]} badge.` : ''}`)

// ---- what one person did --------------------------------------------------------------------------
export interface Source { sessions: Record<string, SessionLog>; logs: ActivityLog[]; weights: Record<string, number>; planner: { since?: string }; /** maxes they typed themselves */ typedMax?: readonly { exId: string; date: string; kg: number; reps: number }[] }
/** The days with a finished workout, a logged lift or something else they counted as a workout, oldest first. */
export function workoutDates(s: Pick<Source, 'sessions' | 'logs'>): string[] {
  return [...new Set([...Object.values(s.sessions).filter((x) => x.finishedAt && x.exercises.some((e) => e.sets.length)).map((x) => x.date), ...s.logs.filter((l) => l.lift || l.workout).map((l) => l.date)])].sort()
}
/** The day they started: the first thing they ever saved. */
export function startDate(s: Source): string | undefined {
  return [s.planner.since, workoutDates(s)[0], Object.keys(s.weights).sort()[0]].filter((x): x is string => !!x).sort()[0]
}
export interface FirstBest { date: string; exId: string; was: Best; now: Best }
/** The first time any exercise beat its own earlier best: more weight, or more reps with the same weight. */
export function firstBest(h: Record<string, Best[]>): FirstBest | undefined {
  let out: FirstBest | undefined
  for (const [exId, list] of Object.entries(h)) {
    let top = list[0]
    for (const b of list.slice(1)) {
      if (b.kg > top.kg + 0.01 || (Math.abs(b.kg - top.kg) <= 0.01 && b.reps > top.reps)) { if (!out || b.date < out.date) out = { date: b.date, exId, was: top, now: b }; break }
    }
  }
  return out
}

/** Years count when they hold enough workouts, so the badge says how many years someone really trained. */
function timeBadges(start: string, dates: string[], today: string): Badge[] {
  const out: Badge[] = [], add = (m: Mark, date: string) => out.push({ id: `time:${m.months}`, kind: 'time', name: timeName(m), text: timeText(m), size: markSize(m), date })
  for (const m of [mark(0), mark(1)]) {
    const day = monthsAfter(start, m.months), nth = dates[m.need - 1]
    if (nth && day <= today && nth <= today) add(m, nth > day ? nth : day)
  }
  let years = 0
  for (let y = 1; monthsAfter(start, y * 12) <= today; y++) {
    const from = monthsAfter(start, (y - 1) * 12), to = monthsAfter(start, y * 12)
    if (dates.filter((d) => d >= from && d < to).length >= YEAR_NEEDS) add(mark(++years + 1), to)
  }
  return out
}

/** Everything earned so far, oldest first. */
export function earned(s: Source, today: string): Badge[] {
  const dates = workoutDates(s).filter((d) => d <= today), start = startDate(s), best = firstBest(liftHistory(s.sessions, s.logs, s.typedMax))
  return [
    ...countsUpTo(dates.length).map((n): Badge => ({ id: `workouts:${n}`, kind: 'workouts', name: countName(n), text: countText(n), size: countSize(n), date: dates[n - 1] })),
    ...(best ? [{ id: 'best', kind: 'best', name: 'First personal best', text: `You beat your old best on ${getExercise(best.exId).name}.`, size: 'small', date: best.date } satisfies Badge] : []),
    ...gainBadges(s, today).flatMap(({ date, how: _, left: __, ...b }): Badge[] => (date ? [{ ...b, date }] : [])),
    ...holidayBadges(dates, today).flatMap(({ date, next: _, ...b }): Badge[] => (date ? [{ ...b, date }] : [])),
    ...(start ? timeBadges(start, dates, today) : []),
  ].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

// ---- how close the next one is ----------------------------------------------------------------------
export interface Dot { /** the badge it stands for */ id: string; label: string; name: string; size: Size; got: boolean }
export interface Track { /** the next badge */ name: string; left: string; /** 0 to 1 along the whole line */ at: number; dots: Dot[] }
/** A line of landmarks around the next one, always with a big one to look forward to. `at` fills between the dots, which are evenly spaced. */
function line(dots: Dot[], part: number): Pick<Track, 'at' | 'dots'> {
  const next = dots.findIndex((d) => !d.got), from = Math.max(0, next - 2)
  const big = dots.findIndex((d, k) => k >= next && d.size === 'big'), shown = dots.slice(from, Math.max(from + 5, big + 1)), at = next - from
  // the first stretch starts at zero, before the first dot
  return { dots: shown, at: Math.min(1, (at + part) / shown.length) }
}
const short = (n: number) => (n >= 1000 ? `${n / 1000}k` : String(n))
export function workoutTrack(total: number): Track {
  const next = nextCount(total), before = countsUpTo(total).pop() ?? 0, all = countsUpTo(total)
  for (let n = next, k = 0; k < 8; k++, n = nextCount(n)) all.push(n)
  const left = next - total
  return { name: countName(next), left: left === 1 ? '1 more workout' : `${left.toLocaleString('en-US')} more workouts`, ...line(all.map((n) => ({ id: `workouts:${n}`, label: short(n), name: countName(n), size: countSize(n), got: n <= total })), (total - before) / (next - before)) }
}
export function timeTrack(s: Source, today: string): Track | undefined {
  const start = startDate(s)
  if (!start) return undefined
  const dates = workoutDates(s), have = timeBadges(start, dates, today).length
  // the first mark they do not have yet. A later one never comes before it.
  const next = mark(have), day = nextTimeDate(start, have, today), need = next.months < 12 ? next.need - dates.length : next.need - dates.filter((d) => d >= monthsAfter(day, -12) && d < day).length
  const from = next.months === 1 ? start : monthsAfter(day, next.months === 6 ? -5 : next.months === 12 ? -6 : -12)
  const span = (a: string, b: string) => Math.round((parseYmd(b).getTime() - parseYmd(a).getTime()) / 864e5), days = Math.max(0, span(today, day))
  const when = days === 0 ? '' : days === 1 ? '1 more day' : days < 60 ? `${days} more days` : `about ${Math.round(days / 30.4)} more months`
  // far ahead, how many workouts it takes is noise
  const work = need > 0 && days < 60 ? `at least ${need} more ${need === 1 ? 'workout' : 'workouts'}` : ''
  const marks = Array.from({ length: have + 8 }, (_, k) => mark(k))
  return {
    name: timeName(next), left: [when, work].filter(Boolean).join(' and ') || 'Today',
    ...line(marks.map((m, k) => ({ id: `time:${m.months}`, label: m.months < 12 ? `${m.months}m` : `${m.months / 12}y`, name: timeName(m), size: markSize(m), got: k < have })), Math.min(1, Math.max(0, span(from, today) / Math.max(1, span(from, day))))),
  }
}
export function nextTimeDate(start: string, have: number, today: string): string {
  if (have < 2) { const d = monthsAfter(start, mark(have).months); return d > today ? d : today }
  let y = 1
  while (monthsAfter(start, y * 12) <= today) y++
  return monthsAfter(start, y * 12)
}

// ---- looking back ---------------------------------------------------------------------------------
export interface Story { workouts: number; favourite?: string; lifts: { exId: string; first: Best; best: Best }[] }
/** What happened between two days: workouts, the exercise done most, and the lifts that grew most. Never body weight. */
export function story(s: Pick<Source, 'sessions' | 'logs'>, from: string, to: string): Story {
  const inside = (d: string) => d >= from && d <= to
  const lists = Object.entries(liftHistory(s.sessions, s.logs)).map(([exId, l]) => ({ exId, l: l.filter((b) => inside(b.date)) })).filter((x) => x.l.length)
  const lifts = lists.filter((x) => x.l.length > 1 && x.l[0].kg > 0).map(({ exId, l }) => ({ exId, first: l[0], best: l.reduce((a, b) => (b.kg > a.kg || (b.kg === a.kg && b.reps > a.reps) ? b : a)) }))
    .filter((x) => x.best.kg > x.first.kg + 0.01).sort((a, b) => Number(getExercise(b.exId).big) - Number(getExercise(a.exId).big) || b.best.kg / b.first.kg - a.best.kg / a.first.kg).slice(0, 3)
  return { workouts: workoutDates(s).filter(inside).length, favourite: [...lists].sort((a, b) => b.l.length - a.l.length)[0]?.exId, lifts }
}

/** Someone who was away for 2 weeks or more is welcomed, and told that everything still counts. */
export const AWAY_DAYS = 14
export function awayFor(s: Pick<Source, 'sessions' | 'logs'>, today: string): number | undefined {
  const dates = workoutDates(s), last = dates[dates.length - 1]
  if (!last) return undefined
  const n = Math.round((parseYmd(today).getTime() - parseYmd(last).getTime()) / 864e5)
  return n >= AWAY_DAYS ? n : undefined
}

// ---- once a year: "Has anything changed?" -------------------------------------------------------------
/** The newest year whose question is due: from the first Sunday on or after the anniversary. */
export function yearlyDue(s: Source, asked: Record<string, string>, today: string): number | undefined {
  const start = startDate(s)
  if (!start) return undefined
  let y = 0
  for (let k = 1; ; k++) {
    const day = parseYmd(monthsAfter(start, k * 12)), sunday = ymd(addDays(day, 6 - weekdayIndex(day)))
    if (sunday > today) break
    y = k
  }
  return y && !asked[`year:${y}`] ? y : undefined
}
export const cleanSeen = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length < 40).slice(-500) : [])
