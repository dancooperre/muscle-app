import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Library } from '../data/library'
import { ANY_TIME, BREAKFAST } from '../data/mealtimes'
import { ALL_TASTES } from '../data/tastes'
import { ALLERGENS } from './allergens'
import { EMPTY_FOOD, addShopping, cleanFood, dayOf, mealsFor, type FoodState } from './food'
import { mealFor } from './library'
import { COOK, capFor, cleanMenu, clearChosen, eatPick, EMPTY_MENU, fillMenu, fixMenu, hasCarbs, kindOf, menuDates, menuNeeds, menuPool, pickOf, setPick, syncShopping, tasteFits, tastesIn, toCook, type Choose, type Menu, type PlanDay } from './menu'
import type { Profile } from './types'
import { addDays, parseYmd, ymd } from './week'

const { meals } = JSON.parse(readFileSync('src/data/library.json', 'utf8')) as Library
const P = { age: 30, sex: 'male', goal: 'lean', meals: 4, budget: 'medium', dislikes: '', allergies: [], dairyFree: false } as unknown as Profile
const MON = '2026-12-28', FOCUS: PlanDay['focus'][] = ['Legs', 'Rest', 'Push', 'Rest', 'Upper', 'Rest', 'Rest']
const week = (p: Profile, kcal = 2900, protein = 160): PlanDay[] => FOCUS.map((focus, k) => ({ date: ymd(addDays(parseYmd(MON), k)), focus, slots: mealsFor({ kcal, protein }, { kcal: 650, protein: 50 }, p.meals) }))
const choose = (p: Profile, x: Partial<Choose> = {}): Choose => ({ days: week(p), menu: EMPTY_MENU, meals, p, food: { likes: [], hidden: [], ideas: [] }, ...x })
const picks = (m: Menu) => Object.entries(m.days).flatMap(([date, d]) => Object.entries(d).map(([slot, x]) => ({ date, slot, ...x })))
const meal = (id: string) => meals.find((m) => m.id === id)!

describe('choose for me', () => {
  it('knows only meals that are in the library', () => { for (const id of [...BREAKFAST, ...ANY_TIME]) expect(meal(id), id).toBeTruthy(); for (const id of ANY_TIME) expect(BREAKFAST.has(id)).toBe(true) })
  it('fills every place, with a breakfast in the morning and never the same dinner twice', () => {
    for (const n of [2, 3, 4, 5, 6]) {
      const p = { ...P, meals: n }, m = fillMenu(choose(p)), l = picks(m)
      expect(l).toHaveLength(7 * n)
      for (const x of l.filter((y) => kindOf(y.slot) === 'breakfast')) expect(BREAKFAST.has(x.id), x.name).toBe(true)
      for (const x of l.filter((y) => kindOf(y.slot) === 'main')) expect(meal(x.id).snack || meal(x.id).dessert, x.name).toBeFalsy()
      const cooked = l.filter((y) => kindOf(y.slot) === 'main' && !y.left).map((y) => y.id)
      expect(new Set(cooked).size).toBe(cooked.length)
    }
  })
  it('stays inside the time they have to cook', () => {
    const menu: Menu = { days: {}, time: { 0: 'easy', 1: 'easy', 5: 'hard' } }, m = fillMenu(choose(P, { menu }))
    for (const x of picks(m)) if (!x.left) expect(x.mins, `${x.date} ${x.name}`).toBeLessThanOrEqual(capFor(x.slot, (menu.time as Record<string, keyof typeof COOK>)[(parseYmd(x.date).getDay() + 6) % 7] ?? 'medium'))
  })
  it('never plans an allergy, a dislike or a meal with an X, at any age or diet', () => {
    const people: Partial<Profile>[] = [...Object.keys(ALLERGENS).map((a) => ({ allergies: [a] as never })), { eats: 'vegan', dairyFree: true }, { eats: 'vegetarian' }, { eats: 'fish' }, { dairyFree: true }, { dislikes: 'chicken, rice' }, { age: 15 }]
    for (const x of people) {
      const p = { ...P, ...x } as Profile, hidden = ['r018', 'r025', 'r043'], l = picks(fillMenu(choose(p, { food: { likes: [], hidden, ideas: [] } })))
      expect(l.length, JSON.stringify(x)).toBe(28)
      for (const y of l) { expect(mealFor(meal(y.id), p), `${JSON.stringify(x)} ${y.name}`).toBeTruthy(); expect(hidden).not.toContain(y.id) }
    }
  })
  it('gives meals with a star more often', () => {
    const likes = ['r018', 'r039', 'r080', 'r128'], count = (l: string[]) => [1, 2, 3, 4, 5, 6].reduce((n, seed) => n + picks(fillMenu(choose(P, { seed, food: { likes: l, hidden: [], ideas: [] } }))).filter((x) => likes.includes(x.id)).length, 0)
    expect(count(likes)).toBeGreaterThan(count([]) + 4)
  })
  it('puts rice, pasta, potatoes or bread in the dinner of a leg day', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) expect(hasCarbs(meal(fillMenu(choose(P, { seed })).days[MON].dinner.id))).toBe(true)
  })
  it('comes close to the calories of the day for adults, and gives one serving under 18', () => {
    for (const seed of [1, 2, 3, 4]) for (const d of Object.values(fillMenu(choose(P, { seed })).days)) { const n = Object.values(d).reduce((a, x) => a + x.kcal * x.n, 0); expect(n).toBeGreaterThan(2250 * 0.8); expect(n).toBeLessThan(2250 * 1.2) }
    expect(picks(fillMenu(choose({ ...P, age: 15, goal: 'max' } as Profile))).every((x) => x.n === 1)).toBe(true)
  })
  it('another seed gives another week, and their own picks stay', () => {
    const own = setPick(EMPTY_MENU, MON, 'dinner', pickOf(meal('r039'), 1, { mine: true })), a = fillMenu(choose(P, { menu: own, seed: 1 })), b = fillMenu(choose(P, { menu: clearChosen(a, week(P).map((d) => d.date)), seed: 2 }))
    expect(b.days[MON].dinner.id).toBe('r039')
    expect(picks(a).filter((x, i) => x.id !== picks(b)[i]?.id).length).toBeGreaterThan(8)
  })
  it('leftovers come from the 3 days before, never more than the recipe makes', () => {
    let seen = 0
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const m = fillMenu(choose(P, { seed, menu: { days: {}, time: { 1: 'easy', 3: 'easy', 4: 'easy' } } }))
      for (const x of picks(m).filter((y) => y.left)) { seen++; const gap = (parseYmd(x.date).getTime() - parseYmd(x.left!).getTime()) / 86400000; expect(gap).toBeGreaterThan(0); expect(gap).toBeLessThan(3.1); expect(Object.values(m.days[x.left!]).some((y) => y.id === x.id && !y.left)).toBe(true) }
      for (const x of picks(m).filter((y) => !y.left)) if (toCook(m, x.date, x.slot) > x.n) expect(toCook(m, x.date, x.slot)).toBeLessThanOrEqual(meal(x.id).serves)
    }
    expect(seen).toBeGreaterThan(5)
  })
})

describe('only some foods', () => {
  it('finds each food in at least one meal, and does not mix up look-alikes', () => {
    for (const t of ALL_TASTES) expect(meals.some((m) => tastesIn(m).includes(t.id)), t.label).toBe(true)
    const of = (what: string) => tastesIn({ name: '', items: [[what, 1, 'each', 1]] })
    expect(of('olive oil')).toEqual([]); expect(of('low-sodium chicken broth')).toEqual([]); expect(of('frozen green beans')).toEqual(['peas']); expect(of('sweet potatoes')).toEqual(['sweetpotato']); expect(of('light coconut milk')).toEqual(['coconut']); expect(of('rice vinegar')).toEqual([]); expect(of('egg noodles (dry)')).toEqual(['pasta']); expect(of('tomato paste')).toEqual([])
  })
  it('the plan stays with what they ticked, also with a short list', () => {
    const p = { ...P, tastes: 'some', foodsLiked: ['chicken', 'eggs', 'rice', 'cheese', 'bread', 'oats', 'milk', 'banana', 'nuts', 'yogurt', 'onion', 'berries', 'potato'] } as Profile, l = picks(fillMenu(choose(p)))
    expect(l).toHaveLength(28)
    for (const x of l) expect(tasteFits(meal(x.id), p), x.name).toBe(true)
    expect(menuPool(meals, { ...p, foodsLiked: [] }, []).length).toBeLessThan(5)
    expect(fillMenu(choose({ ...p, foodsLiked: ['lamb'] } as Profile)).days[MON]).toBeDefined()
  })
})

describe('changing it', () => {
  const m = setPick(setPick(EMPTY_MENU, MON, 'dinner', pickOf(meal('r018'), 1)), '2026-12-29', 'lunch', pickOf(meal('r018'), 1, { left: MON }))
  it('leftovers follow a new dinner when it makes enough, and are cooked fresh when it does not', () => {
    expect(setPick(m, MON, 'dinner', pickOf(meal('r039'), 1, { mine: true }), 4).days['2026-12-29'].lunch).toMatchObject({ id: 'r039', left: MON })
    const one = setPick(m, MON, 'dinner', pickOf(meal('x070'), 1), 1).days['2026-12-29'].lunch
    expect(one.id).toBe('r018'); expect(one.left).toBeUndefined()
    expect(setPick(m, MON, 'dinner', undefined).days['2026-12-29'].lunch.left).toBeUndefined()
  })
  it('a new allergy or fewer meals a day changes only what has to change', () => {
    const a = fillMenu(choose(P)), p = { ...P, allergies: ['egg'] } as unknown as Profile, r = fixMenu(choose(p, { menu: a }))
    expect(r.changed).toBeGreaterThan(0)
    for (const x of picks(r.menu)) expect(mealFor(meal(x.id), p), x.name).toBeTruthy()
    expect(picks(r.menu)).toHaveLength(28)
    expect(fixMenu(choose(P, { menu: a })).changed).toBe(0)
    expect(picks(fixMenu(choose({ ...P, meals: 3 }, { menu: a })).menu)).toHaveLength(21)
  })
  it('gives the rest of the week in the middle of it, and all 7 days for next week', () => {
    expect(menuDates('2026-12-31', false)).toEqual(['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
    expect(menuDates('2027-01-03', false)).toEqual(['2027-01-03'])
    expect(menuDates('2027-01-03', true)[0]).toBe('2027-01-04'); expect(menuDates('2026-12-31', true)).toHaveLength(7)
  })
})

describe('eating and shopping', () => {
  const slot = mealsFor({ kcal: 2400, protein: 150 }, undefined, 3)[2]
  it('a ticked meal counts once, and under 18 only its name is new', () => {
    const x = pickOf(meal('r039'), 1.5), adult = dayOf(eatPick(EMPTY_FOOD, MON, slot, x, { age: 30 }, 5), MON).meals.dinner, teen = dayOf(eatPick(EMPTY_FOOD, MON, slot, x, { age: 15 }, 5), MON).meals.dinner
    expect(adult).toMatchObject({ kcal: Math.round(meal('r039').kcal * 1.5), what: 'Smash burgers with oven fries' })
    expect(teen).toMatchObject({ kcal: slot.kcal, what: 'Smash burgers with oven fries' })
  })
  it('buys what is cooked, leftovers included, and nothing twice', () => {
    const m = setPick(setPick(EMPTY_MENU, MON, 'dinner', pickOf(meal('r039'), 1)), '2026-12-29', 'lunch', pickOf(meal('r039'), 1, { left: MON })), beef = (l: { name: string; amount?: number }[]) => l.find((x) => /ground beef/i.test(x.name))?.amount
    const grams = meal('r039').items!.find((i) => /ground beef/i.test(i[0]))![3]
    expect(beef(menuNeeds(m, meals, P, MON))).toBe(Math.round(grams / 2))
    expect(menuNeeds(m, meals, P, '2026-12-29')).toEqual([])
    const eggs = menuNeeds(setPick(EMPTY_MENU, MON, 'breakfast', pickOf(meal('r052'), 1)), meals, P, MON).find((x) => x.name === 'Large eggs')
    expect(eggs).toMatchObject({ unit: 'piece', plan: true }); expect(Number.isInteger(eggs!.amount)).toBe(true)
  })
  it('keeps what they typed, bought or took off, and only asks for the difference', () => {
    const need = (amount: number) => [{ name: 'Rice', amount, unit: 'g' as const, plan: true as const }]
    let f: FoodState = addShopping(EMPTY_FOOD, [{ name: 'Rice', amount: 50, unit: 'g' }])
    f = syncShopping(f, need(200)); expect(f.shopping.map((x) => x.amount)).toEqual([50, 200])
    expect(syncShopping(f, need(300)).shopping[1]).toMatchObject({ id: f.shopping[1].id, amount: 300 })
    const got = { ...f, shopping: f.shopping.map((x) => (x.plan ? { ...x, done: true } : x)) }
    expect(syncShopping(got, need(150)).shopping).toEqual(got.shopping)
    expect(syncShopping(got, need(300)).shopping.map((x) => [x.amount, !!x.done])).toEqual([[50, false], [200, true], [100, false]])
    expect(syncShopping(got, need(300), true).shopping.map((x) => x.amount)).toEqual([50, 300])
    expect(syncShopping({ ...f, shopping: f.shopping.map((x) => (x.plan ? { ...x, gone: true as const } : x)) }, need(200)).shopping.filter((x) => !x.gone)).toHaveLength(1)
    expect(addShopping(f, [{ name: 'Rice', amount: 10, unit: 'g' }]).shopping.map((x) => x.amount)).toEqual([60, 200])
  })
  it('is saved, and a damaged one never breaks the app', () => {
    const menu = fillMenu(choose(P, { menu: { days: {}, time: { 2: 'easy' } } }))
    expect(cleanFood(JSON.parse(JSON.stringify({ ...EMPTY_FOOD, menu }))).menu).toEqual(menu)
    expect(cleanMenu({ days: { [MON]: { dinner: { id: 4 }, lunch: 'x' }, nope: {} }, time: { 9: 'easy', 1: 'never' } })).toEqual({ days: {}, time: {} })
    expect(cleanMenu('x')).toBeUndefined()
  })
})
