import { describe, expect, it } from 'vitest'
import { DISHES } from '../data/dishes'
import { FOODS } from '../data/foods'
import { standing, pointsOf } from './dayline'
import { cleanFood, dayOf, eaten, EMPTY_FOOD, logMeal, mealsFor, toggleMeal } from './food'
import { mealName, mealTotal, menuFood, readMeal } from './mealtext'

const names = (t: string) => readMeal(t).map((l) => `${l.food?.name ?? '?'} ${l.grams}`)
describe('a meal in their own words', () => {
  it('splits it and finds every food, cooked and not raw', () => {
    expect(names('2 eggs, toast with butter and a glass of orange juice')).toEqual(['Egg 100', 'White bread 58', 'Butter 14', 'Orange juice 248'])
    expect(names('I had steak, mashed potatoes and green beans')).toEqual(['Steak, sirloin 170', 'Mashed potatoes 210', 'Green beans 125'])
    expect(names('200 g chicken breast\n1 cup rice')).toEqual(['Chicken breast 200', 'White rice 158'])
  })
  it('keeps names that belong together, and a splash of milk is not a glass', () => {
    expect(names('mac and cheese')).toEqual(['Mac and cheese 244'])
    expect(names('tuna salad')).toEqual(['Tuna salad 103'])
    expect(names('coffee with milk')).toEqual(['Black coffee 240', 'Whole milk 30'])
  })
  it('builds known dishes from foods, more of them when they say so', () => {
    expect(names('PB&J')).toEqual(['Peanut butter 32', 'Jam 20', 'White bread 58'])
    const one = mealTotal(readMeal('1 taco')).kcal, three = mealTotal(readMeal('three tacos')).kcal
    expect(Math.abs(three - one * 3)).toBeLessThan(6)
    expect(readMeal('3 tacos').every((l) => l.guess)).toBe(true)
  })
  it('never makes something up: what it does not know has no food', () => {
    expect(readMeal('xyzzy stew surprise and a banana').map((l) => !!l.food).pop()).toBe(true)
    expect(readMeal('flibber')[0].food).toBeUndefined(); expect(readMeal('  ')).toEqual([])
  })
  it('every dish uses real foods', () => { for (const d of DISHES) for (const [n, g] of d.parts) { expect(FOODS.some((f) => f.name === n), n).toBe(true); expect(g).toBeGreaterThan(0) } })
  it('takes the numbers of a menu as they are', () => expect(mealTotal([{ text: 'x', food: menuFood('Spicy bowl', 730, 41), grams: 100 }])).toMatchObject({ kcal: 730, protein: 41 }))
})

describe('on the day', () => {
  const day = '2026-12-22', lines = readMeal('2 eggs and toast'), e = { ...mealTotal(lines), what: mealName(lines) }, noon = new Date(2026, 11, 22, 12, 30).getTime()
  const meals = mealsFor({ kcal: 2800, protein: 140 }, undefined, 3), lunch = meals[1]
  it('takes the place of our estimate, so nothing counts twice', () => {
    const f = logMeal(toggleMeal(EMPTY_FOOD, day, lunch), day, lunch.id, e, noon)
    expect(eaten(dayOf(f, day)).kcal).toBe(e.kcal)
    expect(pointsOf(dayOf(f, day), meals, { wake: '07:00', sleep: '23:00', shake: '16:00' }, day)[0]).toMatchObject({ min: 750, name: 'Lunch: Egg, White bread' })
    expect(eaten(dayOf(toggleMeal(f, day, lunch), day)).kcal).toBe(0) // and can be taken off again
  })
  it('extra food comes on top, and both come back from a backup', () => {
    const f = logMeal(logMeal(EMPTY_FOOD, day, lunch.id, e, noon), day, undefined, e, noon), back = cleanFood(JSON.parse(JSON.stringify(f)))
    expect(eaten(dayOf(back, day)).kcal).toBe(e.kcal * 2); expect(dayOf(back, day).meals[lunch.id].what).toBe(e.what)
  })
  it('says where the day stands for each kind of plan', () => {
    expect(standing('max', 2000, 3000)).toBe('1,000 kcal to go today.'); expect(standing('cut', 1500, 2000)).toBe('500 kcal left today.')
    expect(standing('max', 3300, 3000)).toMatch(/fine on this plan/); expect(standing('lean', 3200, 3000)).toMatch(/close enough/); expect(standing('cut', 2300, 2000)).toMatch(/eat normally tomorrow/)
    for (const g of ['hard', 'max', 'lean', 'same', 'cut'] as const) for (const k of [0, 1900, 2050, 2500, 4000]) expect(standing(g, k, 2000)).not.toMatch(/bad|fail|too much|burn/i)
  })
})
