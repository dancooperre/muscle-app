import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Library } from '../data/library'
import { ANY_TIME, BREAKFAST, LUNCH_ONLY, LUNCH_TOO, MICROWAVE, NO_HEAT, PREMADE, SIDE_TOO } from '../data/mealtimes'
import { STORES, findLink, searchWords } from '../data/stores'
import { alwaysHave, addShopping, buyAgain, cleanFood, clearBought, EMPTY_FOOD, mealsFor, putBack, setShop, stepShop, takeOff, type FoodState, type ShopItem } from './food'
import { effortOf } from './library'
import { GROUPS, byName, columns, groupsOf } from './mealgroups'
import { ALWAYS, cleanMenu, EMPTY_MENU, fillMenu, heatFor, heatOn, menuNeeds, syncShopping, type Menu, type PlanDay } from './menu'
import type { Profile } from './types'
import { addDays, parseYmd, ymd } from './week'

const { meals } = JSON.parse(readFileSync('src/data/library.json', 'utf8')) as Library
const P = { age: 30, sex: 'male', goal: 'lean', meals: 4, budget: 'medium', dislikes: '', allergies: [], dairyFree: false } as unknown as Profile
const MON = '2026-12-28', DATES = Array.from({ length: 7 }, (_, k) => ymd(addDays(parseYmd(MON), k)))
const days: PlanDay[] = DATES.map((date) => ({ date, focus: 'Rest', slots: mealsFor({ kcal: 2900, protein: 160 }, { kcal: 650, protein: 50 }, 4) }))
const plan = (menu: Menu, p = P) => fillMenu({ days, menu, meals, p, food: { likes: [], hidden: [], ideas: [] } })
const picks = (m: Menu) => Object.entries(m.days).flatMap(([date, d]) => Object.values(d).map((x) => ({ date, x, meal: meals.find((y) => y.id === x.id)! })))

describe('the columns of the Meals page', () => {
  it('only knows meals that exist', () => { for (const s of [BREAKFAST, ANY_TIME, LUNCH_ONLY, LUNCH_TOO, SIDE_TOO, NO_HEAT, MICROWAVE, PREMADE]) for (const id of s) expect(meals.some((m) => m.id === id), id).toBe(true) })
  it('puts every meal in at least one, and fills all six', () => {
    for (const m of meals) expect(groupsOf(m).length, `${m.id} ${m.name}`).toBeGreaterThan(0)
    for (const [k, l] of Object.entries(columns(meals))) expect(l.length, k).toBeGreaterThan(14)
  })
  it('sorts each one from A to Z', () => {
    for (const l of Object.values(columns(meals))) expect([...l].sort(byName)).toEqual(l)
    expect(['Zucchini', 'apple pie', '15-minute beans'].map((name) => ({ name })).sort(byName).map((x) => x.name)).toEqual(['apple pie', '15-minute beans', 'Zucchini'])
  })
  it('keeps desserts out of the snacks, and has the names Dan asked for', () => {
    expect(columns(meals).snack.some((m) => m.dessert)).toBe(false)
    expect(Object.values(GROUPS)).toEqual(['Breakfast', 'Lunch', 'Dinner', 'Sides', 'Snacks', 'Desserts'])
  })
})

describe('without much of a kitchen', () => {
  it('a side dish is never planned as a meal', () => { for (const kitchen of [undefined, 'micro', 'none'] as const) for (const { meal } of picks(plan({ ...EMPTY_MENU, ...(kitchen ? { kitchen } : {}) }))) expect(meal.side).toBeUndefined() })
  it('plans only what they can heat, for every way of eating', () => {
    for (const kitchen of ['micro', 'none'] as const) for (const eats of ['all', 'fish', 'vegetarian'] as const) {
      const menu: Menu = { ...EMPTY_MENU, kitchen }, l = picks(plan(menu, { ...P, eats }))
      expect(l.length).toBe(28)
      for (const { date, x, meal } of l) expect(heatFor(meal), `${kitchen} ${eats} ${x.name}`).toBeLessThanOrEqual(heatOn(menu, date))
    }
  })
  it('pre-made is never called easy, and never needs a stove', () => {
    for (const m of meals) if (PREMADE.has(m.id)) { expect(effortOf(m)).toBe('premade'); expect(heatFor(m), m.name).toBeLessThan(2); expect((m.items ?? []).map((i) => i[0]).join(), m.name).not.toMatch(/raw|eggs|potato/) }
  })
  it('a whole pre-made week has pre-made food, without one dinner twice in a row', () => {
    const time = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, 'none' as const]))
    for (const eats of ['all', 'vegetarian'] as const) {
      const m = plan({ ...EMPTY_MENU, time }, { ...P, eats }), l = picks(m)
      expect(l).toHaveLength(28)
      if (eats === 'all') for (const { x, meal } of l) expect(effortOf(meal), x.name).toBe('premade')
      const d = DATES.map((k) => m.days[k].dinner.id); for (let k = 1; k < 7; k++) expect(d[k], `${eats} ${d}`).not.toBe(d[k - 1])
    }
    expect(picks(plan({ ...EMPTY_MENU, time }, { ...P, eats: 'vegan', dairyFree: true })).every(({ meal }) => heatFor(meal) < 2)).toBe(true)
  })
  it('a day without cooking gets no cooking, unless it is leftovers', () => {
    const menu: Menu = { ...EMPTY_MENU, time: { 0: 'none', 2: 'none' } }
    for (const { date, x, meal } of picks(plan(menu))) if ([DATES[0], DATES[2]].includes(date) && !x.left) expect(heatFor(meal), x.name).toBeLessThanOrEqual(heatOn(menu, date))
  })
})

describe('skipping the groceries', () => {
  const full = plan(EMPTY_MENU), need = (m: Menu, f?: FoodState) => menuNeeds(m, meals, P, MON, f)
  it('keeps the meals and leaves the list empty, for one plan or for good', () => {
    expect(need(full).length).toBeGreaterThan(10)
    for (const to of [DATES[6], ALWAYS]) { const m: Menu = { ...full, noShop: { from: MON, to } }; expect(need(m)).toEqual([]); expect(Object.keys(m.days)).toHaveLength(7) }
  })
  it('does not touch what they typed, and comes back', () => {
    let f = addShopping({ ...EMPTY_FOOD, menu: full }, [{ name: 'Dish soap' }])
    f = syncShopping(f, need(full)); const n = f.shopping.length
    f = syncShopping({ ...f, menu: { ...full, noShop: { from: MON, to: ALWAYS } } }, [])
    expect(f.shopping.map((x) => x.name)).toEqual(['Dish soap'])
    expect(syncShopping(f, need(full)).shopping).toHaveLength(n)
  })
  it('is still there after a restart, and rubbish is not', () => {
    expect(cleanMenu({ days: {}, noShop: { from: MON, to: ALWAYS }, kitchen: 'micro', time: { 1: 'none' } })).toMatchObject({ noShop: { from: MON, to: ALWAYS }, kitchen: 'micro', time: { 1: 'none' } })
    const bad = cleanMenu({ days: {}, noShop: { from: 'x', to: 3 }, kitchen: 'campfire' }); expect(bad?.noShop).toBeUndefined(); expect(bad?.kitchen).toBeUndefined()
  })
})

describe('changing the shopping list', () => {
  const list = (): FoodState => syncShopping({ ...EMPTY_FOOD, menu: plan(EMPTY_MENU) }, menuNeeds(plan(EMPTY_MENU), meals, P, MON))
  const again = (f: FoodState) => syncShopping(f, menuNeeds(f.menu!, meals, P, MON, f)), there = (f: FoodState, name: string) => f.shopping.some((x) => x.name === name && !x.gone)
  it('takes something off for good, and Undo brings it back', () => {
    const f = list(), x = f.shopping[0], off = again(takeOff(f, x.id))
    expect(there(off, x.name)).toBe(false); expect(there(putBack(off, [x]), x.name)).toBe(true)
  })
  it('an amount they changed stays', () => {
    const f = list(), x = f.shopping.find((y) => y.unit === 'g')!, n = stepShop(x, true)
    expect(n).toBeGreaterThan(x.amount!); expect(again(setShop(f, x.id, n)).shopping.find((y) => y.name === x.name)?.amount).toBe(n)
  })
  it('never goes down to nothing', () => { for (const x of [{ amount: 1, unit: 'piece' }, { amount: 10, unit: 'g' }, {}] as ShopItem[]) expect(stepShop(x, false)).toBeGreaterThan(0) })
  it('what is always at home is never asked for again', () => { const f = list(), x = f.shopping[0]; expect(there(again(alwaysHave(f, x.name)), x.name)).toBe(false) })
  it('remembers what they bought, and buys it again without doubles', () => {
    let f = addShopping(EMPTY_FOOD, [{ name: 'Milk', amount: 2, unit: 'cup' as never }, { name: 'Eggs' }])
    f = clearBought({ ...f, shopping: f.shopping.map((x) => ({ ...x, done: true })) })
    expect(f.shopping).toEqual([]); expect(f.bought).toHaveLength(2)
    f = buyAgain(addShopping(f, [{ name: 'eggs' }]))
    expect(f.shopping.map((x) => x.name).sort()).toEqual(['Milk', 'eggs'])
  })
  it('all of it survives a restart', () => {
    const f = { ...EMPTY_FOOD, pantry: ['Salt'], store: 'kroger', bought: [{ name: 'Milk' }], plain: { tacos: 2 } }
    expect(cleanFood(JSON.parse(JSON.stringify(f)))).toMatchObject({ pantry: ['Salt'], store: 'kroger', bought: [{ name: 'Milk' }], plain: { tacos: 2 } })
  })
  it('a store only ever gets the name of one food', () => {
    expect(searchWords('Canned black beans (drained), low sodium')).toBe('canned black beans')
    for (const s of STORES) { expect(s.url).toMatch(/^https:/); const l = findLink(s, 'Peanut butter & jelly'); if (l) expect(l.endsWith('peanut%20butter%20%26%20jelly')).toBe(true) }
  })
})
