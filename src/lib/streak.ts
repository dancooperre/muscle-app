import { isAbs } from './abs'
import { isRecovery } from './recovery'
import { holidayOff, type HolidayPrefs } from './holidays'
import { entries, type Entry } from './history'
import type { DayCheck } from './daycheck'
import type { FoodState } from './food'
import type { SessionLog } from './session'
import type { Daily } from './trend'
import { addDays, parseYmd, ymd, type ActivityLog } from './week'

/**
 * Days they really used the app: the day they entered a workout, a meal, a shake, a weigh-in or the daily check. Something filled in
 * later for an earlier day counts for the day they typed it, and nothing before their first day counts. Rest days never break it, so it never asks anyone
 * to train on a rest day, and a second workout on one day adds nothing. The weight from the first questions is not a weigh-in.
 */
/** This many days in a row with nothing at all, and it starts over. The longest gap in our plans is 3 rest days. */
export const QUIET = 4
export interface StreakSource { sessions: Record<string, SessionLog>; logs: readonly ActivityLog[]; food: Pick<FoodState, 'days'>; checks: Record<string, DayCheck>; weights?: Daily; /** the day each weigh-in was typed in */ weighOn?: Record<string, string>; planner: { holidays?: HolidayPrefs; /** the day they set up the app */ since?: string } }
export interface Streak { /** days they showed up without a long gap */ now: number; best: number; /** today is in it */ today: boolean; /** tomorrow is too late */ last: boolean }

const next = (date: string, n = 1) => ymd(addDays(parseYmd(date), n))
/** The day of a saved moment. Things without one (older data) keep the day they are for. */
const FIRST = Date.UTC(2025, 0, 1), LAST = Date.UTC(2100, 0, 1)
const dayAt = (at: number | undefined, date: string) => (at && at > FIRST && at < LAST ? ymd(new Date(at)) : date)
/** The id of a logged workout starts with the moment it was typed in (`addLog`, ActivityLogCard). */
const typedOn = (e: Entry) => dayAt(e.session ? e.session.startedAt : parseInt(e.log!.id.slice(0, 8), 36), e.date)
/** Sleep can be filled in for the past 7 nights. Before `on` was saved, only how they felt proves they were here that day. */
const checkedOn = (d: string, c: DayCheck) => (c.on && Object.keys(c).length > 1 ? c.on : c.sleep || c.sore ? d : undefined)
export function activeDays(s: StreakSource): Set<string> {
  const out = new Set(entries(s).filter((e) => e.counts).map(typedOn))
  for (const l of s.logs) if (isAbs(l) || isRecovery(l)) out.add(typedOn({ key: '', date: l.date, no: 0, log: l, counts: false }))
  for (const [d, x] of Object.entries(s.food.days)) for (const e of [...Object.values(x.meals), ...x.log]) out.add(dayAt(e.at, d))
  for (const [d, c] of Object.entries(s.checks)) { const on = checkedOn(d, c); if (on) out.add(on) }
  // weigh-ins from before `weighOn` keep the day they are for, but the weight from the first questions never counts
  const since = s.planner.since, weighed = Object.keys(s.weights ?? {}).sort(), setup = since ?? weighed[0]
  for (const d of weighed) { const on = s.weighOn?.[d] ?? (d === setup ? undefined : d); if (on) out.add(on) }
  return since ? new Set([...out].filter((d) => d >= since)) : out
}
/** Days between two dates that had nothing on them. Holidays they have off are not counted. Stops at the limit. */
function quietDays(after: string, before: string, h?: HolidayPrefs): number {
  let n = 0
  for (let d = next(after); d < before && n < QUIET; d = next(d)) if (!holidayOff(d, h)) n++
  return n
}
export function streakOf(s: StreakSource, today: string): Streak {
  const days = [...activeDays(s)].filter((d) => d <= today).sort(), h = s.planner.holidays
  let run = 0, best = 0, prev = ''
  for (const d of days) {
    run = prev && quietDays(prev, d, h) < QUIET ? run + 1 : 1
    best = Math.max(best, run); prev = d
  }
  const quiet = prev ? quietDays(prev, today, h) : QUIET, done = prev === today
  const now = quiet < QUIET ? run : 0
  return { now, best, today: done, last: !done && now > 0 && quiet === QUIET - 1 && !holidayOff(today, h) }
}
export const streakTitle = (n: number): string => (n ? `${n}-day streak` : 'Start a streak')
export function streakText(s: Streak): string {
  if (s.today) return s.now === 1 && s.best > 1 ? `A fresh start. Your best is ${s.best} days.` : 'Today counts. See you tomorrow.'
  if (s.last) return `Log one thing today to keep it: a meal, your shake or a workout.`
  if (!s.now) return s.best ? `Your best is ${s.best} days, and your badges stay. One thing today starts a new one.` : 'Log a meal, your shake or a workout, and day 1 is done.'
  return `A meal, your shake or a workout makes it ${s.now + 1}.`
}
