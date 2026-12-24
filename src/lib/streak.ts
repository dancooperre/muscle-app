import { holidayOff, type HolidayPrefs } from './holidays'
import { trainedDays } from './history'
import type { DayCheck } from './daycheck'
import type { FoodState } from './food'
import type { SessionLog } from './session'
import { addDays, parseYmd, ymd, type ActivityLog } from './week'

/**
 * Days they showed up: a workout, a meal, a shake or the daily check. Rest days never break it, so it never asks anyone
 * to train on a rest day, and a second workout on one day adds nothing. Weigh-ins do not count, on purpose.
 */
/** This many days in a row with nothing at all, and it starts over. The longest gap in our plans is 3 rest days. */
export const QUIET = 4
export interface StreakSource { sessions: Record<string, SessionLog>; logs: readonly ActivityLog[]; food: Pick<FoodState, 'days'>; checks: Record<string, DayCheck>; planner: { holidays?: HolidayPrefs } }
export interface Streak { /** days they showed up without a long gap */ now: number; best: number; /** today is in it */ today: boolean; /** tomorrow is too late */ last: boolean }

const next = (date: string, n = 1) => ymd(addDays(parseYmd(date), n))
export function activeDays(s: StreakSource): Set<string> {
  const out = trainedDays(s)
  for (const [d, x] of Object.entries(s.food.days)) if (x.log.length || Object.keys(x.meals).length) out.add(d)
  for (const [d, c] of Object.entries(s.checks)) if (Object.keys(c).length) out.add(d)
  return out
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
