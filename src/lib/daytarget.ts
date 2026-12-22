import { isDeloadWeek, programWeek } from './program'
import { targetsFor } from './tuning'
import type { Profile } from './types'
import { addDays, logsInWeek, parseYmd, planWeek, weekKey, weekdayIndex, weeklyKcalAdjust, type DayPlan } from './week'
import { weekArgs, type WeekSource } from './weekargs'

export type PlanSource = WeekSource & { programStart?: string }
/** The seven days of one week, the same ones the Plan tab shows. `on` is the day the calorie target is read for. */
export function weekDays(s: PlanSource, p: Profile, key: string, on = key): { days: DayPlan[]; week: number } {
  const { kcal, protein } = targetsFor(p, s.tuning, on)
  const kcalAdjust = s.weeks[key] ? s.weeks[key].kcalAdjust : weeklyKcalAdjust(logsInWeek(s.logs, weekKey(addDays(parseYmd(key), -7)))).kcal
  const week = programWeek(s.programStart ?? key, key)
  return { week, days: planWeek({ ...weekArgs(s, key), profile: p, baseKcal: kcal, baseProtein: protein, kcalAdjust, deload: isDeloadWeek(week), weekNo: week }).days }
}
/** Calories and protein for one day, the same numbers the Plan tab shows. */
export function dayTarget(s: PlanSource, p: Profile, date: string): { kcal: number; protein: number; week: number; workout: boolean } {
  const d = parseYmd(date), { days, week } = weekDays(s, p, weekKey(d), date), day = days[weekdayIndex(d)]
  return { kcal: day.kcal, protein: day.protein, week, workout: day.focus !== 'Rest' }
}
