import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Library } from '../data/library'
import { mealPlan } from './calextras'
import { EMPTY_FOOD, logMeal, toggleMeal, type FoodState } from './food'
import { cleanMenu, EMPTY_MENU, flows, followed, menuNeeds, pickOf, sameDish, setFollow, setPick, swapped } from './menu'
import type { Profile } from './types'

const { meals } = JSON.parse(readFileSync('src/data/library.json', 'utf8')) as Library
const P = { age: 30, goal: 'lean', meals: 3, dislikes: '', allergies: [] } as unknown as Profile
const MON = '2026-12-28', TUE = '2026-12-29', meal = meals.find((m) => m.id === 'r039')!
const menu = setPick(setPick(EMPTY_MENU, MON, 'dinner', pickOf(meal, 1)), TUE, 'lunch', { ...pickOf(meal, 1), left: MON })
const food: FoodState = { ...EMPTY_FOOD, menu }
const ate = (f: FoodState, what: string) => logMeal(f, MON, 'dinner', { kcal: 700, protein: 30, what }, 1)

describe('following the meal plan, or not', () => {
  it('hides the plan from the day they stop, keeps it, and brings it back', () => {
    const off = setFollow(menu, false, MON)
    expect(flows(off, '2026-12-27')).toBe(false); expect(flows(off, MON)).toBe(true); expect(flows(off, '2027-06-01')).toBe(true)
    expect(followed({ menu: off }).days).toEqual({})
    expect(menuNeeds(off, meals, P, MON)).toEqual([])
    expect(mealPlan(P, { times: {} }, { ...food, menu: off }, MON).meals).toEqual([])
    expect(cleanMenu(JSON.parse(JSON.stringify(off)))?.flow).toEqual(off.flow)
    expect(setFollow(off, true, MON).days).toEqual(menu.days)
  })
  it('people who stopped the Sunday question and planned nothing go without one', () => {
    expect(flows({ ...EMPTY_MENU, off: true }, MON)).toBe(true)
    expect(flows({ ...menu, off: true }, MON)).toBe(false)
    expect(flows(EMPTY_MENU, MON)).toBe(false)
    expect(flows(setFollow({ ...EMPTY_MENU, off: true }, true, MON), MON)).toBe(false)
  })
})
describe('something else than planned', () => {
  it('takes the place of the meal, and its leftovers are bought and cooked fresh', () => {
    const f = ate(food, 'pepperoni pizza'), real = followed(f)
    expect(swapped(f)).toEqual([`${MON}/dinner`])
    expect(real.days[MON]).toBeUndefined(); expect(real.days[TUE].lunch.left).toBeUndefined()
    expect(menuNeeds(menu, meals, P, TUE)).toEqual([])
    expect(menuNeeds(menu, meals, P, TUE, f).length).toBeGreaterThan(2)
    expect(followed(toggleMeal(f, MON, { id: 'dinner' } as never))).toEqual(menu) // taking the log off brings the plan back
  })
  it('the planned meal in their own words is no change', () => {
    expect(swapped(ate(food, meal.name))).toEqual([]); expect(swapped(ate(food, 'Burgers'))).toEqual([])
    expect(sameDish('tacos', 'Huevos rancheros bowls')).toBe(false); expect(sameDish('', 'Chili')).toBe(false)
  })
})
