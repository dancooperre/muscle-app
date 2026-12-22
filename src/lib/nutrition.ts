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

/** Extra calories a day for each goal. Under 18 the two bigger ones are 100 lower. */
const SURPLUS: Record<Goal, { adult: number; teen: number }> = {
  max: { adult: 600, teen: 500 },
  hard: { adult: 500, teen: 400 },
  lean: { adult: 300, teen: 300 },
  same: { adult: 0, teen: 0 },
  cut: { adult: 0, teen: 0 },
}
export const surplusFor = (goal: Goal, age = 18): number => SURPLUS[goal][age < 18 ? 'teen' : 'adult']

export const GOAL_LABEL: Record<Goal, string> = {
  hard: 'Gain weight',
  max: 'Max bulk',
  lean: 'Build muscle and stay lean',
  same: 'Gain muscle, same weight',
  cut: 'Build muscle and lose fat',
}

/** Never eat below this: a crash diet loses muscle. */
export const calorieFloor = (sex: Sex): number => (sex === 'male' ? 1500 : 1200)

/**
 * Modest deficit for fat loss: 300 to 500 kcal below maintenance, never more than 25% of it,
 * and never below the calorie floor or the basal metabolic rate.
 */
export function deficitFor(i: { sex: Sex; kg: number; cm: number; age: number; days: number }): number {
  const maint = maintenanceKcal(i.sex, i.kg, i.cm, i.age, i.days)
  let d = maint < 2200 ? 300 : maint >= 3000 ? 500 : 400
  d = Math.min(d, Math.round(maint * 0.25))
  const floor = Math.max(calorieFloor(i.sex), Math.round(bmr(i.sex, i.kg, i.cm, i.age)))
  d = Math.min(d, Math.max(0, maint - floor))
  return Math.max(0, d)
}

export function maintenanceKcal(sex: Sex, kg: number, cm: number, age: number, days: number): number {
  return Math.round(bmr(sex, kg, cm, age) * activityFactor(days))
}

/** Daily calorie target, rounded to nearest 10. */
export function calorieTarget(i: {
  sex: Sex; kg: number; cm: number; age: number; days: number; goal: Goal
}): number {
  const maint = maintenanceKcal(i.sex, i.kg, i.cm, i.age, i.days)
  const raw = i.goal === 'cut' ? maint - deficitFor(i) : maint + surplusFor(i.goal, i.age)
  return Math.round(raw / 10) * 10
}

/**
 * Gaining: 1.8 g per kg (range 1.6 to 2.2).
 * Losing fat: 2.2 g per kg (range 1.8 to 2.4), capped at 250 g, to protect muscle in a deficit.
 * Same weight: like losing fat. With no extra calories, protein does the building.
 * Max bulk: 2.2 g per kg, or 2 g under 18, with the same cap.
 */
export function proteinPerKg(goal: Goal, age = 18): number {
  if (goal === 'max') return age < 18 ? 2 : 2.2
  return goal === 'cut' || goal === 'same' ? 2.2 : 1.8
}
const PROTEIN_CAP = 250
export function proteinTarget(kg: number, goal: Goal = 'lean', age = 18): { grams: number; min: number; max: number } {
  const cap = (g: number) => (goal !== 'hard' && goal !== 'lean' ? Math.min(PROTEIN_CAP, Math.round(g)) : Math.round(g))
  const [min, max] = goal === 'cut' || goal === 'same' ? [1.8, 2.4] : [1.6, 2.2]
  return { grams: cap(proteinPerKg(goal, age) * kg), min: cap(min * kg), max: cap(max * kg) }
}

/** What is left for carbs once protein and fat (a quarter of the calories) are covered. */
export const carbTarget = (kcal: number, protein: number): number => Math.max(0, Math.round((kcal * 0.75 - protein * 4) / 4 / 5) * 5)

/** Target loss 0.5 to 1% of body weight a week (kg). */
export function weeklyLossRange(kg: number): { min: number; max: number } {
  return { min: Math.round(kg * 0.005 * 100) / 100, max: Math.round(kg * 0.01 * 100) / 100 }
}

export const CUT_STEP_KCAL = 150

/**
 * Every 2 weeks, compare the two weekly average weights (kg, older first).
 * Losing less than 0.5% a week: eat 150 kcal less (never below the floor).
 * Losing more than 1% a week: eat 150 kcal more. In range: no change.
 */
export function cutCheck(i: { sex: Sex; kg: number; kcal: number; avgWeeks: [number, number] }): { kcal: number; change: number; rate: number; why: string } {
  const [a, b] = i.avgWeeks
  const rate = a > 0 ? Math.round(((a - b) / a) * 1000) / 10 : 0 // % of body weight lost per week, 1 decimal
  const floor = calorieFloor(i.sex)
  if (rate < 0.5) {
    const next = Math.max(floor, i.kcal - CUT_STEP_KCAL)
    const change = next - i.kcal
    return {
      kcal: next, change, rate,
      why: change === 0
        ? `You lost ${rate}% a week, below the 0.5% goal, but ${i.kcal} kcal is already near the safe floor. Check your portions and steps before eating less.`
        : `You lost ${rate}% of body weight a week, below the 0.5% goal. Eat ${-change} kcal less a day.`,
    }
  }
  if (rate > 1) {
    return { kcal: i.kcal + CUT_STEP_KCAL, change: CUT_STEP_KCAL, rate, why: `You lost ${rate}% of body weight a week, faster than 1%. Eat ${CUT_STEP_KCAL} kcal more a day to protect your muscle.` }
  }
  return { kcal: i.kcal, change: 0, rate, why: `You lost ${rate}% of body weight a week, inside the 0.5 to 1% goal. No change.` }
}

/** Daily step goal: starts gentle, rises 1,000 every 2 weeks, stops at 10,000. */
export function stepGoal(i: { heavyBeginner?: boolean; week: number }): number {
  const start = i.heavyBeginner ? 6000 : 7000
  return Math.min(10000, start + 1000 * Math.floor(Math.max(0, i.week - 1) / 2))
}

/** Heavier beginners start with joint-friendly choices until week 6. */
export const GENTLE_WEEKS = 5
export function isHeavyBeginner(i: { level: string; weightKg: number; heightCm: number }): boolean {
  const bmi = i.weightKg / Math.pow(i.heightCm / 100, 2)
  return (i.level === 'new' || i.level === 'beginner') && bmi >= 30
}

/** Target gain 0.25 to 0.5% of body weight a week (kg). */
export function weeklyGainRange(kg: number): { min: number; max: number } {
  return { min: Math.round(kg * 0.0025 * 100) / 100, max: Math.round(kg * 0.005 * 100) / 100 }
}
