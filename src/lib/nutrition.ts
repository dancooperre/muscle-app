import type { Goal, Sex } from './types'

/** Mifflin-St Jeor basal metabolic rate (kcal/day). */
export function bmr(sex: Sex, kg: number, cm: number, age: number): number {
  return 10 * kg + 6.25 * cm - 5 * age + (sex === 'male' ? 5 : -161)
}

/** 2-3 days x1.45, 4 days x1.55, 5-6 days x1.65 */
export function activityFactor(daysPerWeek: number): number {
  if (daysPerWeek <= 3) return 1.45
  if (daysPerWeek === 4) return 1.55
  return 1.65
}

export const surplusFor = (goal: Goal): number => (goal === 'hard' ? 500 : 300)

export function maintenanceKcal(sex: Sex, kg: number, cm: number, age: number, days: number): number {
  return Math.round(bmr(sex, kg, cm, age) * activityFactor(days))
}

/** Daily calorie target, rounded to nearest 10. */
export function calorieTarget(i: {
  sex: Sex; kg: number; cm: number; age: number; days: number; goal: Goal
}): number {
  const raw = maintenanceKcal(i.sex, i.kg, i.cm, i.age, i.days) + surplusFor(i.goal)
  return Math.round(raw / 10) * 10
}

/** 1.8 g per kg (range 1.6 to 2.2). */
export function proteinTarget(kg: number): { grams: number; min: number; max: number } {
  return { grams: Math.round(1.8 * kg), min: Math.round(1.6 * kg), max: Math.round(2.2 * kg) }
}

/** Target gain 0.25 to 0.5% of body weight a week (kg). */
export function weeklyGainRange(kg: number): { min: number; max: number } {
  return { min: Math.round(kg * 0.0025 * 100) / 100, max: Math.round(kg * 0.005 * 100) / 100 }
}
