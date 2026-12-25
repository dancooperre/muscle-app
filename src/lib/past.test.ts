import { describe, expect, it } from 'vitest'
import { FOODS, type Food } from '../data/foods'
import library from '../data/library.json'
import type { Meal } from '../data/library'
import { eatFood } from './again'
import { eatDish } from './bites'
import { addEntry, cleanFood, dayOf, eaten, EMPTY_FOOD, logMeal, remember, saveProduct, type FoodState } from './food'
import { common, eatPast, everything, pastFoods, recent } from './past'
import { somethingFood } from './something'
import type { Profile } from './types'

const P = { age: 30, goal: 'lean', allergies: [], dislikes: '' } as unknown as Profile, TEEN = { ...P, age: 15 } as Profile
const food = (n: string): Food => FOODS.find((x) => x.name === n)!
const meals = (library as unknown as { meals: Meal[] }).meals, brownies = meals.find((m) => /black bean brownies/i.test(m.name))!
const D = (n: number) => `2026-12-${String(n).padStart(2, '0')}`
const names = (l: { name: string }[]) => l.map((x) => x.name)
/** Two weeks of eating, with every way to log something. */
function weeks(p: Profile): FoodState {
  const mine = somethingFood("Grandma's pie", 'slice', 300, 4, true)
  let f = saveProduct(EMPTY_FOOD, mine)
  f = eatFood(f, D(1), mine, mine.grams, p, 'imperial')
  for (const d of [2, 3, 4]) f = eatFood(f, D(d), food('Banana'), 118, p, 'imperial')
  for (const d of [3, 5]) f = eatDish(f, D(d), brownies, 1, p)
  for (const d of [4, 5]) f = logMeal(f, D(d), 'lunch', { kcal: p.age < 18 ? 0 : 700, protein: p.age < 18 ? 0 : 40, what: '2 tacos and rice' }, Date.parse(`${D(d)}T12:30:00`))
  f = addEntry(f, D(5), { name: 'Quick calories', kind: 'quick', kcal: 200, protein: 0 })
  f = addEntry(f, D(5), { name: 'Starter', kind: 'shake', kcal: 510, protein: 39 })
  f = eatFood(f, D(6), food('Whole milk'), 244, p, 'imperial')
  f = remember(f, food('White rice').id, 158) // part of the tacos meal
  return cleanFood(JSON.parse(JSON.stringify(f)))
}

describe('eat it again: recent, most common and all', () => {
  for (const [who, p] of [['adults', P], ['teens', TEEN]] as const) it(`has everything they put in, for ${who}, and no shakes, drinks or bare calories`, () => {
    const l = pastFoods(weeks(p), p, meals)
    expect(names(everything(l))).toEqual(['2 tacos and rice', 'Banana', brownies.name, "Grandma's pie", 'White rice'].sort((a, b) => a.localeCompare(b)))
    expect(names(everything(l, 'tac'))).toEqual(['2 tacos and rice'])
    expect(names(recent(l))).not.toContain('White rice') // only part of a meal
    expect(l.find((x) => x.name === 'Banana')!.times).toBe(3)
  })
  it('the last one is first in recent', () => {
    let f = weeks(P)
    f = eatFood(f, D(7), food('Banana'), 118, P, 'imperial')
    expect(names(recent(pastFoods(f, P, meals)))[0]).toBe('Banana')
  })
  it('most common is by kind, only what they had at least twice', () => {
    const l = pastFoods(weeks(P), P, meals)
    expect(names(common(l, 'snack'))).toEqual(['Banana']); expect(names(common(l, 'dessert'))).toEqual([brownies.name]); expect(names(common(l, 'meal'))).toEqual(['2 tacos and rice'])
  })
  it('a meal takes its own place again, and is extra when that is taken', () => {
    const f = weeks(P), x = pastFoods(f, P, meals).find((y) => y.slot)!, slots = ['breakfast', 'lunch', 'dinner']
    const one = eatPast(f, D(9), x, P, 'imperial', slots), two = eatPast(one, D(9), x, P, 'imperial', slots)
    expect(dayOf(one, D(9)).meals.lunch).toMatchObject({ what: '2 tacos and rice', kcal: 700 }); expect(dayOf(one, D(9)).log).toEqual([])
    expect(dayOf(two, D(9)).log).toHaveLength(1); expect(eaten(dayOf(two, D(9))).kcal).toBe(1400)
    expect(dayOf(eatPast(f, D(9), x, P, 'imperial', ['dinner']), D(9)).log).toHaveLength(1) // they no longer plan a lunch
  })
  it('a recipe keeps its pieces, and under 18 no number is ever saved', () => {
    const f = weeks(P), x = pastFoods(f, P, meals).find((y) => y.name === brownies.name)!, e = dayOf(eatPast(f, D(9), x, P, 'imperial', []), D(9)).log[0]
    expect(e.piece?.of).toBe(brownies.name); expect(e.kcal).toBe(brownies.kcal)
    for (const y of pastFoods(f, TEEN, meals)) expect(eaten(dayOf(eatPast(f, D(9), y, TEEN, 'imperial', ['lunch']), D(9)))).toMatchObject({ kcal: 0, protein: 0 })
  })
  it('something in their own words goes where it belongs', () => {
    const kind = (name: string) => pastFoods(addEntry(EMPTY_FOOD, D(1), { name, kind: 'food', kcal: 300, protein: 5 }), P)[0].kind
    expect([kind('Chocolate chip cookies'), kind('Popcorn'), kind('Turkey sandwich with an apple'), kind('Beef chili')]).toEqual(['dessert', 'snack', 'meal', 'meal'])
  })
  it('leaves out what they can not have', () => {
    const l = names(pastFoods(weeks(P), { ...P, allergies: ['egg'] } as Profile, meals)), egg = /egg/i.test(JSON.stringify(brownies.items))
    expect(l).toContain('Banana'); expect(l.includes(brownies.name)).toBe(!egg)
    expect(names(pastFoods(addEntry(EMPTY_FOOD, D(1), { name: 'Shrimp fried rice', kind: 'food', kcal: 500, protein: 20 }), { ...P, allergies: ['shellfish'] } as Profile))).toEqual([])
  })
})
