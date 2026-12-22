import { describe, expect, it } from 'vitest'
import { activityFactor, bmr, calorieTarget, maintenanceKcal, proteinTarget, weeklyGainRange } from './nutrition'

describe('bmr', () => {
  it('men: 10kg + 6.25cm - 5age + 5', () => expect(bmr('male', 80, 180, 25)).toBe(1805))
  it('women: ... - 161', () => expect(bmr('female', 60, 165, 30)).toBe(600 + 1031.25 - 150 - 161))
})
describe('activityFactor', () => {
  it('maps days to factors', () => {
    expect(activityFactor(2)).toBe(1.45)
    expect(activityFactor(3)).toBe(1.45)
    expect(activityFactor(4)).toBe(1.55)
    expect(activityFactor(5)).toBe(1.65)
    expect(activityFactor(6)).toBe(1.65)
  })
})
describe('calorieTarget', () => {
  const base = { sex: 'male' as const, kg: 80, cm: 180, age: 25, days: 4 }
  it('maintenance', () => expect(maintenanceKcal('male', 80, 180, 25, 4)).toBe(Math.round(1805 * 1.55)))
  it('lean bulk adds 300', () => expect(calorieTarget({ ...base, goal: 'lean' })).toBe(3100))
  it('hard gainer adds 500', () => expect(calorieTarget({ ...base, goal: 'hard' })).toBe(3300))
})
describe('protein and gain', () => {
  it('1.8 g/kg with 1.6-2.2 range', () => {
    expect(proteinTarget(70)).toEqual({ grams: 126, min: 112, max: 154 })
  })
  it('0.25-0.5% a week', () => expect(weeklyGainRange(80)).toEqual({ min: 0.2, max: 0.4 }))
})

import { CUT_STEP_KCAL, GENTLE_WEEKS, GOAL_LABEL, calorieFloor, cutCheck, deficitFor, isHeavyBeginner, stepGoal, surplusFor, weeklyLossRange } from './nutrition'

describe('fat loss: calories', () => {
  const man = { sex: 'male' as const, kg: 100, cm: 180, age: 30, days: 3 }
  const maint = maintenanceKcal('male', 100, 180, 30, 3)
  it('is a modest deficit of 300 to 500 kcal', () => {
    const d = deficitFor(man)
    expect(d).toBeGreaterThanOrEqual(300)
    expect(d).toBeLessThanOrEqual(500)
  })
  it('target is maintenance minus the deficit, rounded to 10', () => {
    expect(calorieTarget({ ...man, goal: 'cut' })).toBe(Math.round((maint - deficitFor(man)) / 10) * 10)
    expect(calorieTarget({ ...man, goal: 'cut' })).toBeLessThan(maint)
  })
  it('bigger maintenance gets a bigger deficit, smaller gets 300', () => {
    expect(deficitFor({ sex: 'female', kg: 60, cm: 160, age: 40, days: 3 })).toBe(300)
    expect(deficitFor({ sex: 'male', kg: 140, cm: 190, age: 25, days: 5 })).toBe(500)
  })
  it('never more than 25% of maintenance and never below the floor', () => {
    for (const kg of [45, 55, 70, 90, 130]) for (const sex of ['male', 'female'] as const) {
      const i = { sex, kg, cm: 165, age: 35, days: 3 }
      const m = maintenanceKcal(sex, kg, 165, 35, 3)
      const d = deficitFor(i)
      expect(d).toBeLessThanOrEqual(Math.round(m * 0.25))
      expect(calorieTarget({ ...i, goal: 'cut' })).toBeGreaterThanOrEqual(Math.min(m, calorieFloor(sex)) - 5)
    }
  })
  it('never goes below the calorie floor for a small person', () => {
    const i = { sex: 'female' as const, kg: 40, cm: 150, age: 60, days: 2 }
    expect(calorieTarget({ ...i, goal: 'cut' })).toBeGreaterThanOrEqual(Math.min(maintenanceKcal('female', 40, 150, 60, 2), 1200) - 5)
  })
  it('gaining goals are unchanged', () => {
    expect(surplusFor('lean')).toBe(300)
    expect(surplusFor('hard')).toBe(500)
    expect(surplusFor('cut')).toBe(0)
  })
})

describe('fat loss: protein and weekly loss', () => {
  it('2.2 g/kg with a 1.8 to 2.4 range', () => {
    expect(proteinTarget(100, 'cut')).toEqual({ grams: 220, min: 180, max: 240 })
    expect(proteinTarget(80, 'cut')).toEqual({ grams: 176, min: 144, max: 192 })
  })
  it('is capped at 250 g', () => expect(proteinTarget(160, 'cut').max).toBe(250))
  it('gaining protein is still 1.8 g/kg', () => expect(proteinTarget(70, 'hard').grams).toBe(126))
  it('0.5 to 1% of body weight a week', () => expect(weeklyLossRange(100)).toEqual({ min: 0.5, max: 1 }))
  it('has a label for each goal', () => expect(Object.values(GOAL_LABEL)).toEqual(['Gain weight', 'Max bulk', 'Build muscle and stay lean', 'Gain muscle, same weight', 'Build muscle and lose fat']))
})

describe('cutCheck (every 2 weeks, from weekly average weight)', () => {
  const base = { sex: 'male' as const, kg: 100, kcal: 2400 }
  it('losing too slowly: -150 kcal', () => {
    const r = cutCheck({ ...base, avgWeeks: [100, 99.9] })
    expect(r.change).toBe(-CUT_STEP_KCAL)
    expect(r.kcal).toBe(2250)
  })
  it('losing too fast: +150 kcal', () => {
    const r = cutCheck({ ...base, avgWeeks: [100, 98.5] })
    expect(r.change).toBe(CUT_STEP_KCAL)
    expect(r.kcal).toBe(2550)
  })
  it('on track: no change', () => {
    const r = cutCheck({ ...base, avgWeeks: [100, 99.2] })
    expect(r.change).toBe(0)
    expect(r.kcal).toBe(2400)
  })
  it('gaining is treated as too slow', () => expect(cutCheck({ ...base, avgWeeks: [100, 100.4] }).change).toBe(-150))
  it('never cuts below the floor', () => {
    const r = cutCheck({ sex: 'female', kg: 60, kcal: 1250, avgWeeks: [60, 60] })
    expect(r.kcal).toBe(1200)
    expect(cutCheck({ sex: 'female', kg: 60, kcal: 1200, avgWeeks: [60, 60] }).change).toBe(0)
  })
  it('explains why', () => expect(cutCheck({ ...base, avgWeeks: [100, 100] }).why).toMatch(/0\.5%/))
})

describe('step goal and joint-friendly start', () => {
  it('starts at 7,000 and rises 1,000 every 2 weeks to 10,000', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 20].map((w) => stepGoal({ week: w }))).toEqual([7000, 7000, 8000, 8000, 9000, 9000, 10000, 10000])
  })
  it('heavier beginners start at 6,000', () => expect(stepGoal({ heavyBeginner: true, week: 1 })).toBe(6000))
  it('heavier beginner means new or beginner with BMI 30 or more', () => {
    expect(isHeavyBeginner({ level: 'new', weightKg: 100, heightCm: 175 })).toBe(true)
    expect(isHeavyBeginner({ level: 'beginner', weightKg: 100, heightCm: 175 })).toBe(true)
    expect(isHeavyBeginner({ level: 'intermediate', weightKg: 100, heightCm: 175 })).toBe(false)
    expect(isHeavyBeginner({ level: 'new', weightKg: 70, heightCm: 175 })).toBe(false)
  })
  it('lasts 5 weeks, so heavier lifts start in week 6', () => expect(GENTLE_WEEKS).toBe(5))
})
