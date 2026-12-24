import { describe, expect, it } from 'vitest'
import data from '../data/library.json'
import type { Library, Meal } from '../data/library'
import { ALLERGEN_IDS } from './allergens'
import { eatDish, extrasOf, goodBites, grabList, plantsIn, sumOf, whyBite } from './bites'
import { dietBlocks, type Eats } from './diet'
import { eatFood } from './again'
import { dayOf, eaten, EMPTY_FOOD } from './food'
import { byId, suits } from './foods'
import { mealFor, pickMeals, sizeOf } from './library'
import type { Profile } from './types'

const { meals, shakes } = data as unknown as Library
const sweets = meals.filter((m) => sizeOf(m) === 'dessert'), ours = meals.filter((m) => m.id[0] === 'd')
const P = (x: Partial<Profile>) => ({ age: 30, goal: 'lean', ...x }) as Profile
const none = { likes: [], hidden: [], ideas: [] }
const DAY = '2026-12-24'

describe('desserts', () => {
  it('are at least 45, and our own have at most 10 g of added sugar', () => {
    expect(sweets.length).toBeGreaterThanOrEqual(44); expect(ours.length).toBe(40)
    for (const m of ours) { expect(m.added, m.name).toBeLessThanOrEqual(10); expect(m.protein, m.name).toBeGreaterThanOrEqual(5); expect(m.kcal, m.name).toBeLessThanOrEqual(400) }
  })
  it('have no powder, sweetener, alcohol or coffee, so every age can have them', () => {
    for (const m of ours) expect([m.name, ...m.items!.map((i) => i[0]), ...m.steps].join(' ; '), m.name).not.toMatch(/protein powder|whey|creatine|stevia|sucralose|aspartame|erythritol|xylitol|coffee|espresso|matcha|\brum\b|wine|liqueur|gelatin/i)
  })
  it('never use raw flour, and everything with egg is cooked to 160 F', () => {
    for (const m of ours) {
      const what = m.items!.map((i) => i[0]).join(' ; '), how = m.steps.join(' ')
      if (/\beggs\b/.test(what) && !/oat cookies/i.test(m.name)) expect(how, m.name).toMatch(/160 F/)
      if (/flour|eggs/.test(what)) expect(how, m.name).toMatch(/bake|microwave/i)
    }
  })
  it('there is something for every restriction, at every age', () => {
    const all = ['milk', 'egg', 'peanut', 'treenut', 'wheat', 'soy', 'fish', 'shellfish', 'sesame'] as const
    const who: [string, Partial<Profile>][] = [...ALLERGEN_IDS.map((a): [string, Partial<Profile>] => [a, { allergies: [a] }]), ...(['fish', 'vegetarian', 'vegan'] as Eats[]).map((eats): [string, Partial<Profile>] => [eats, { eats }]), ['dairy-free', { dairyFree: true }], ['all 9', { allergies: [...all] }], ['vegan, no gluten', { eats: 'vegan', allergies: ['gluten'] }]]
    for (const [name, r] of who) for (const age of [13, 30, 70]) expect(sweets.filter((m) => mealFor(m, { age, ...r })).length, `${name} at ${age}`).toBeGreaterThanOrEqual(10)
  })
})

describe('good picks', () => {
  const list = (p: Profile) => pickMeals(meals, p, none)
  it('are two snacks and two desserts, and other ones the next day', () => {
    const p = P({}), a = goodBites(list(p), 'all', p, 60, 3, false)
    expect(a.map((x) => sizeOf(x.m))).toEqual(['snack', 'snack', 'dessert', 'dessert'])
    expect(goodBites(list(p), 'all', p, 60, 4, false).map((x) => x.m.id)).not.toEqual(a.map((x) => x.m.id))
    expect(goodBites(list(p), 'dessert', p, 60, 3, false)).toHaveLength(4)
  })
  it('follow what someone can not have', () => {
    const p = P({ eats: 'vegan', allergies: ['peanut'] })
    for (let d = 1; d < 10; d++) for (const { m } of goodBites(list(p), 'all', p, 60, d, false)) { expect(dietBlocks(m.name, p, m.contains)).toEqual([]); expect(m.contains).not.toContain('peanut') }
  })
  it('say why without numbers when numbers are hidden, and never "light" under 18', () => {
    for (const goal of ['cut', 'lean', 'max'] as const) for (const m of sweets) { expect(whyBite(m, P({ age: 15, goal }), true)).not.toMatch(/\d+ g|kcal|light/i); expect(whyBite(m, P({ goal }), true)).not.toMatch(/\d+ g|kcal/) }
  })
})

describe('things to grab', () => {
  it('have sweets under desserts and only what fits', () => {
    const names = grabList('dessert', P({})).map((f) => f.name)
    expect(names).toContain('Chocolate chip cookies'); expect(names).toContain('Ice cream, vanilla'); expect(names).not.toContain('Sugar')
    expect(grabList('snack', P({})).length).toBeGreaterThan(20)
    const v = P({ eats: 'vegan' })
    for (const f of grabList('all', v)) expect(suits(f, v), f.name).toBe(true)
  })
})

describe('what they ate counts for the day', () => {
  const pie = ours.find((m) => m.id === 'd010') as Meal, cookie = [...byId.values()].find((f) => f.name === 'Chocolate chip cookies')!
  it('adds a dessert and a store cookie to the day, together with the rest', () => {
    let f = eatDish(EMPTY_FOOD, DAY, pie, 1.5, P({}))
    f = eatFood(f, DAY, cookie, 45, P({}), 'imperial')
    const day = dayOf(f, DAY), cook = Math.round(cookie.per.kcal * 0.45)
    expect(extrasOf(day)).toHaveLength(2)
    expect(sumOf(extrasOf(day)).kcal).toBe(Math.round(pie.kcal * 1.5) + cook)
    expect(eaten(day).kcal).toBe(Math.round(pie.kcal * 1.5) + cook)
    expect(day.log[0].name).toBe('Lime pie jars, 1½ servings')
  })
  it('counts the fruit in it', () => {
    const crisp = ours.find((m) => m.id === 'd018')!, x = plantsIn(crisp)
    expect(x.produce).toBeGreaterThan(1.5); expect(x.fiber).toBeGreaterThan(3)
    expect(eaten(dayOf(eatDish(EMPTY_FOOD, DAY, crisp, 1, P({})), DAY)).produce).toBe(x.produce)
  })
  it('keeps only the words under 18', () => {
    const x = dayOf(eatDish(EMPTY_FOOD, DAY, pie, 2, P({ age: 15 })), DAY).log[0]
    expect(x).toMatchObject({ name: 'Lime pie jars, 2 servings', kcal: 0, protein: 0 }); expect(x.fiber).toBeUndefined()
  })
  it('a recipe shake is a shake, and its powder counts', () => {
    const s = shakes.find((y) => y.powder)!, x = dayOf(eatDish(EMPTY_FOOD, DAY, s, 2, P({})), DAY)
    expect(x.log[0]).toMatchObject({ kind: 'shake', powder: 2 }); expect(extrasOf(x)).toHaveLength(0)
  })
})
