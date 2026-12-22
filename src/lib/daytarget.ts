import { calorieTarget, proteinTarget } from './nutrition'
import { effectiveTrainingDays } from './plan'
import { isDeloadWeek, programWeek } from './program'
import type { Profile } from './types'
import { addDays, logsInWeek, parseYmd, planWeek, weekKey, weekdayIndex, weeklyKcalAdjust } from './week'
import { weekArgs, type WeekSource } from './weekargs'

/** Calories and protein for one day, the same numbers the Plan tab shows. */
export function dayTarget(s: WeekSource & { programStart?: string }, p: Profile, date: string): { kcal: number; protein: number; week: number; workout: boolean } {
  const d = parseYmd(date), key = weekKey(d)
  const kcal = calorieTarget({ sex: p.sex, kg: p.weightKg, cm: p.heightCm, age: p.age, days: effectiveTrainingDays(p), goal: p.goal })
  const protein = proteinTarget(p.weightKg, p.goal, p.age).grams
  const kcalAdjust = s.weeks[key] ? s.weeks[key].kcalAdjust : weeklyKcalAdjust(logsInWeek(s.logs, weekKey(addDays(d, -7)))).kcal
  const week = programWeek(s.programStart ?? key, key)
  const day = planWeek({ ...weekArgs(s, key), profile: p, baseKcal: kcal, baseProtein: protein, kcalAdjust, deload: isDeloadWeek(week), weekNo: week }).days[weekdayIndex(d)]
  return { kcal: day.kcal ?? kcal, protein: day.protein ?? protein, week, workout: day.focus !== 'Rest' }
}
