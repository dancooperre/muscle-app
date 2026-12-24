import { describe, expect, it } from 'vitest'
import { optionsFor, steps } from '../data/quiz'
import { describe as answer } from './answers'
import { goalsFor, withGoal } from './goals'
import { calorieTarget, carbTarget, maintenanceKcal, proteinTarget, surplusFor } from './nutrition'
import { sanitizeProfile } from './sanitize'
import { INGREDIENTS, SHAKES } from '../data/shakes'
import { personalise, recommend } from './shakes'
import type { Profile } from './types'

const body = { sex: 'male', kg: 70, cm: 178, days: 4 } as const

describe('Max bulk', () => {
  it('adds the most calories of all goals, and less for teens', () => {
    const adult = goalsFor(30).map((g) => surplusFor(g, 30)), teen = goalsFor(15).map((g) => surplusFor(g, 15))
    expect(surplusFor('max', 30)).toBe(600)
    expect(surplusFor('max', 30)).toBe(Math.max(...adult))
    expect(surplusFor('max', 15)).toBe(500)
    expect(teen.filter((x) => x === 500)).toHaveLength(1)
    expect(Math.abs(calorieTarget({ ...body, age: 17, goal: 'max' }) - maintenanceKcal('male', 70, 178, 17, 4) - 500)).toBeLessThanOrEqual(5)
    expect(Math.abs(calorieTarget({ ...body, age: 18, goal: 'max' }) - maintenanceKcal('male', 70, 178, 18, 4) - 600)).toBeLessThanOrEqual(5)
  })
  it('sets high protein inside the normal range, capped', () => {
    expect(proteinTarget(70, 'max', 30)).toEqual({ grams: 154, min: 112, max: 154 })
    expect(proteinTarget(70, 'max', 15).grams).toBe(140)
    expect(proteinTarget(200, 'max', 30).grams).toBe(250)
  })
  it('gives the rest of the calories to carbs', () => {
    expect(carbTarget(3400, 154)).toBe(485)
    expect(154 * 4 + 485 * 4 + 3400 * 0.25).toBeCloseTo(3400, -2)
    expect(carbTarget(500, 250)).toBe(0)
  })
})

describe('goals by age', () => {
  const goal = steps.find((s) => s.id === 'goal')!
  const shown = (age?: number) => (goal.kind === 'choice' ? optionsFor(goal.options, { age }).map((o) => o.value) : [])
  it('the quiz shows exactly the goals that fit, each once', () => {
    for (const age of [undefined, 14, 17, 18, 80]) expect(shown(age)).toEqual(goalsFor(age))
    expect(shown(16)).not.toContain('cut')
    expect(goalsFor(13)).toEqual(['lean'])
  })
  it('the hint shows adults the calories the plan really adds, and never a number under 18', () => {
    if (goal.kind !== 'choice') throw new Error('not a choice')
    for (const o of optionsFor(goal.options, { age: 15 })) expect(o.hint).not.toMatch(/kcal|calorie/)
    for (const age of [30]) for (const o of optionsFor(goal.options, { age })) if (o.value !== 'cut' && o.value !== 'same') expect(o.hint).toContain(`+${surplusFor(o.value as 'max', age)} kcal`)
  })
  it('a goal that no longer fits the age becomes the lean one', () => {
    expect(withGoal({ goal: 'cut', age: 16 }).goal).toBe('lean')
    expect(withGoal({ goal: 'max', age: 13 }).goal).toBe('lean')
    expect(withGoal({ goal: 'max', age: 16 }).goal).toBe('max')
    expect(withGoal({ goal: 'cut', age: 40 }).goal).toBe('cut')
    expect(withGoal({ age: 16 })).toEqual({ age: 16 })
    expect(sanitizeProfile({ goal: 'cut', age: 15 }).goal).toBe('lean')
    expect(sanitizeProfile({ goal: 'max', age: 30 }).goal).toBe('max')
  })
  it('My answers names the goal', () => { expect(answer(goal, { goal: 'max', age: 15 }, 'metric')).toBe('Max bulk') })
  it('a teen on Max bulk never gets powders', () => {
    const p = { age: 15, goal: 'max', appetite: 'normal', budget: 'high', dairyFree: false, level: 'intermediate', dislikes: '' } as unknown as Profile
    const s = SHAKES.find((x) => x.id === recommend(p).id)!
    expect(Object.keys(personalise(s.amounts, p).amounts).some((id) => INGREDIENTS[id].adult)).toBe(false)
    expect(recommend({ ...p, age: 30 }).id).toBe('hard')
  })
})
