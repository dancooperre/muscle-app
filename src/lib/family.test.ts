import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Library } from '../data/library'
import { ALLERGEN_IDS } from './allergens'
import { EMPTY_FOOD, cleanFood, mealsFor, type FoodState } from './food'
import { ageNow, allCan, careFor, cleanFamily, dropPerson, eatersOf, familyServings, notFor, portionOf, portionText, savePerson, setAlone, usualPortion, type Person } from './family'
import { mealFor } from './library'
import { EMPTY_MENU, fillMenu, fixMenu, menuNeeds, pickOf, setPick, toCook, weekCost, type Choose, type PlanDay } from './menu'
import type { Profile } from './types'
import { addDays, parseYmd, ymd } from './week'

const { meals } = JSON.parse(readFileSync('src/data/library.json', 'utf8')) as Library
const P = { age: 30, sex: 'male', goal: 'lean', meals: 3, budget: 'medium', dislikes: '', allergies: [], dairyFree: false } as unknown as Profile
const MON = '2026-12-28', at = '2026-12-25'
const who = (name: string, age: number, more: Partial<Person> = {}): Person => ({ id: name, name, age, at, allergies: [], ...more })
const days: PlanDay[] = Array.from({ length: 7 }, (_, k) => ({ date: ymd(addDays(parseYmd(MON), k)), focus: 'Rest', slots: mealsFor({ kcal: 2600, protein: 160 }, undefined, 3) }))
const choose = (people: Person[], more: Partial<FoodState> = {}, p = P): Choose => ({ days, menu: EMPTY_MENU, meals, p, food: { ...EMPTY_FOOD, ...(people.length ? { family: { people } } : {}), ...more } })
const meal = (id: string) => meals.find((m) => m.id === id)!

describe('people at home', () => {
  it('get a year older a year after their age was typed', () => { const p = who('A', 3); expect([ageNow(p, at), ageNow(p, '2027-12-24'), ageNow(p, '2027-12-25'), ageNow(p, '2030-01-01'), ageNow(p, '2025-01-01')]).toEqual([3, 3, 4, 6, 3]) })
  it('start with a portion for their age, and keep the one they changed', () => {
    expect([0, 1, 3, 4, 5, 6, 12, 13, 40].map(usualPortion)).toEqual([0, 0.25, 0.25, 0.5, 0.5, 0.75, 0.75, 1, 1])
    expect(portionOf(who('A', 3, { n: 0.5 }), at)).toBe(0.5)
    expect([0, 0.25, 0.75, 1, 1.5, 2].map(portionText)).toEqual(['nothing from this meal', '1/4 of a serving', '3/4 of a serving', '1 serving', '1 1/2 servings', '2 servings'])
  })
  it('share dinner only, and not on the days they switched off', () => {
    const f = setAlone({ ...EMPTY_FOOD, family: { people: [who('A', 8), who('B', 35)] } }, 1, false)
    expect(eatersOf(f, MON, 'dinner')).toHaveLength(2); expect(eatersOf(f, MON, 'lunch')).toEqual([]); expect(eatersOf(f, '2026-12-29', 'dinner')).toEqual([]); expect(eatersOf(EMPTY_FOOD, MON, 'dinner')).toEqual([])
    expect(familyServings(f, MON, 'dinner')).toBe(1.75); expect(eatersOf(setAlone(f, 1, true), '2026-12-29', 'dinner')).toHaveLength(2)
  })
  it('can be added, changed and removed', () => {
    let f = savePerson(savePerson(EMPTY_FOOD, who('A', 8)), who('B', 35)); f = savePerson(f, who('A', 9))
    expect(f.family!.people.map((x) => x.age)).toEqual([9, 35]); expect(dropPerson(dropPerson(f, 'A'), 'B').family).toBeUndefined()
  })
})

describe('shared dinners', () => {
  it('fit everyone, for every allergy and way of eating, and there is always a dinner', () => {
    for (const x of [...ALLERGEN_IDS.map((a) => who('A', 5, { allergies: [a] })), who('A', 9, { eats: 'vegan' }), who('A', 9, { eats: 'vegetarian' }), who('A', 0, { allergies: ['peanut'] }), who('A', 5, { allergyOther: 'coconut' })]) {
      const m = fillMenu(choose([x, who('B', 40)]))
      for (const d of days) { const y = m.days[d.date]?.dinner; expect(y, `${JSON.stringify(x)} ${d.date}`).toBeTruthy(); expect(allCan(mealFor(meal(y.id), P)!, [x]), `${JSON.stringify(x)} ${y.name}`).toBe(true); expect(notFor(meal(y.id), [x])).toEqual([]) }
    }
  })
  it('a family allergy does not touch the meals they eat alone', () => {
    const a = who('A', 5, { allergies: ['milk', 'egg', 'wheat'] }), l = [1, 2, 3].flatMap((seed) => Object.values(fillMenu({ ...choose([a]), seed }).days).map((d) => d.breakfast.id))
    expect(l.some((id) => !allCan(meal(id), [a]))).toBe(true)
  })
  it('a new allergy at home replaces dinners, also one they picked', () => {
    const cheese = meals.find((m) => m.contains.includes('dairy') && !m.snack && !m.dessert)!, menu = fillMenu({ ...choose([]), menu: setPick(EMPTY_MENU, MON, 'dinner', pickOf(cheese, 1, { mine: true })) })
    const r = fixMenu({ ...choose([who('A', 5, { allergies: ['milk'] })]), menu })
    expect(r.changed).toBeGreaterThan(0); for (const d of days) expect(r.menu.days[d.date].dinner.id && allCan(meal(r.menu.days[d.date].dinner.id), [who('A', 5, { allergies: ['milk'] })])).toBe(true)
  })
  it('cooks, buys and counts the price for everyone', () => {
    const m = setPick(EMPTY_MENU, MON, 'dinner', pickOf(meal('r039'), 1)), f = { family: { people: [who('A', 8), who('B', 35), who('C', 2), who('D', 0)] } }
    expect(toCook(m, MON, 'dinner', f)).toBe(3); expect(toCook(m, MON, 'dinner')).toBe(1)
    const one = menuNeeds(m, meals, P, MON).find((x) => x.unit === 'g')!, all = menuNeeds(m, meals, P, MON, f).find((x) => x.name === one.name)!
    expect(all.amount! / one.amount!).toBeCloseTo(3, 1)
    const c = { ...choose(f.family.people), days: days.slice(0, 1) }, w = weekCost(c, m)
    expect(w.family).toBeCloseTo(w.meals * 2, 5); expect(w.total).toBeCloseTo(w.meals * 3, 5)
    const left = setPick(m, '2026-12-29', 'lunch', pickOf(meal('r039'), 1, { left: MON }))
    expect(toCook(left, MON, 'dinner', f)).toBe(4); expect(toCook(left, '2026-12-29', 'lunch', f)).toBe(0)
  })
  it('says what to do for small children, without numbers about their body', () => {
    const dish = { items: [['walnuts', 1, 'cup', 100], ['canned black beans (drained)', 1, 'can', 250], ['cayenne pepper', 1, 'tsp', 2]] as [string, number, string, number][] }
    const l = careFor(dish, [who('Ann', 2), who('Bo', 0), who('Cy', 7), who('Di', 40)], at).join(' ')
    expect(l).toMatch(/Bo: babies.*honey/); expect(l).toMatch(/Ann: leave out whole or chopped nuts/); expect(l).toMatch(/Ann: mash or cut/); expect(l).toMatch(/Ann and Cy: take their part out/); expect(l).not.toMatch(/Di|kcal|calorie|pound/i)
    expect(careFor({ items: [['natural peanut butter', 1, 'tbsp', 16], ['corn tortillas', 2, 'each', 50]] }, [who('Ann', 2)], at)).toHaveLength(1); expect(careFor(dish, [who('Di', 40)], at)).toEqual([])
  })
})

it('keeps a good family and drops what is broken', () => {
  const people = [who('Mia', 4, { allergies: ['egg'], allergyOther: 'kiwi', eats: 'vegetarian', n: 0.75 })]
  expect(cleanFood(JSON.parse(JSON.stringify({ ...EMPTY_FOOD, family: { people, alone: [2] } }))).family).toEqual({ people, alone: [2] })
  expect(cleanFamily({ people: [{ id: 'x', name: 'A', age: -1, at }, { id: 'y', name: '', age: 4, at }, { id: 'z', name: 'B', age: 4, at, allergies: ['egg', 'nope'], n: 99 }] })).toEqual({ people: [{ id: 'z', name: 'B', age: 4, at, allergies: ['egg'] }] })
  expect(cleanFamily('x')).toBeUndefined()
})
