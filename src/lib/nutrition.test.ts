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
