import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Library } from '../data/library'
import { BLS, OURS, SHAKE_PRICE, USDA } from '../data/prices'
import { BASE, SHAKES } from '../data/shakes'
import { EMPTY_FOOD, cleanFood, mealsFor, type FoodState } from './food'
import { mealFor, pickMeals } from './library'
import { EMPTY_MENU, fillMenu, fitLimit, pickOf, setPick, swapIdeas, swapIn, weekCost, type Choose, type PlanDay } from './menu'
import { cleanMoney, firstSunday, keyOf, listed, mealPrice, moneyDue, ownPrice, ownText, per100, priceUnits, shakePrice, shopPrice, thrift, thriftyPlan, usd } from './prices'
import type { Profile } from './types'
import { addDays, parseYmd, ymd } from './week'

const { meals, shakes } = JSON.parse(readFileSync('src/data/library.json', 'utf8')) as Library
const P = { age: 30, sex: 'male', goal: 'lean', meals: 4, budget: 'medium', dislikes: '', allergies: [], dairyFree: false } as unknown as Profile
const MON = '2026-12-28', LEAN = SHAKES.find((s) => s.id === 'lean')!.amounts
const week = (p: Profile, n = 7): PlanDay[] => Array.from({ length: n }, (_, k) => ({ date: ymd(addDays(parseYmd(MON), k)), focus: 'Rest', slots: mealsFor({ kcal: 2900, protein: 160 }, { kcal: 650, protein: 50 }, p.meals), shake: LEAN }))
const choose = (food: Partial<FoodState> = {}, p = P, n = 7): Choose => ({ days: week(p, n), menu: EMPTY_MENU, meals, p, food: { ...EMPTY_FOOD, ...food } })
const meal = (id: string) => meals.find((m) => m.id === id)!

describe('every food has a price', () => {
  it('knows each ingredient of every meal, shake and swap, from one source only', () => {
    const people = [P, { ...P, dairyFree: true }, { ...P, eats: 'vegan', dairyFree: true }] as Profile[]
    const names = new Set([...meals, ...shakes].flatMap((m) => m.items?.map((i) => i[0]) ?? []).concat(people.flatMap((p) => meals.flatMap((m) => mealFor(m, p)?.items?.map((i) => i[0]) ?? []))))
    expect([...names].filter((n) => !listed(keyOf(n)))).toEqual([])
    const all = [BLS, USDA, OURS].flatMap((x) => Object.keys(x))
    expect(new Set(all).size).toBe(all.length)
    for (const n of Object.values({ ...BLS, ...USDA, ...OURS })) { expect(n).toBeGreaterThan(0.05); expect(n).toBeLessThan(20) }
  })
  it('knows every shake ingredient', () => { for (const id of Object.keys(BASE)) expect(listed(SHAKE_PRICE[id]), id).toBeGreaterThan(0) })
  it('gives a believable price for every meal and shake', () => {
    for (const m of meals) { const n = mealPrice(m)!; expect(n, m.name).toBeGreaterThan(0.1); expect(n, m.name).toBeLessThan(12) }
    for (const s of SHAKES) { expect(shakePrice(s.amounts), s.name).toBeGreaterThan(0.6); expect(shakePrice(s.amounts), s.name).toBeLessThan(6) }
  })
  it('adds up by hand: 226.8 g of rice at $1.115 a pound is about 56 cents', () => {
    expect(mealPrice({ items: [['long-grain white rice (dry)', 1, 'cup', 226.8]], serves: 1 })).toBeCloseTo(0.557, 2)
    expect(mealPrice({ items: [['large eggs', 6, 'each', 300]], serves: 2 })).toBeCloseTo(0.576, 1)
  })
})

describe('their own store', () => {
  it('a price they typed changes every meal with that food, and nothing else', () => {
    const o = { [keyOf('boneless skinless chicken breast')]: ownPrice('boneless skinless chicken breast', 9.07, 1, 'lb')! }
    expect(per100('boneless skinless chicken breast', o)).toBeCloseTo(2, 2)
    const with1 = meals.find((m) => m.items?.some((i) => i[0] === 'boneless skinless chicken breast'))!, without = meals.find((m) => m.items?.length && !m.items.some((i) => /chicken breast/.test(i[0])))!
    expect(mealPrice(with1, o)!).toBeGreaterThan(mealPrice(with1)!)
    expect(mealPrice(without, o)).toBe(mealPrice(without))
  })
  it('prices a line of the list by weight, by the piece and by the spoon', () => {
    expect(shopPrice({ name: 'Bananas', amount: 3.2, unit: 'piece' }, {}, 118)).toBeCloseTo((4 * 118 * listed('bananas')!) / 100, 5)
    expect(shopPrice({ name: 'Bananas', amount: 4, unit: 'piece' }, { bananas: ownPrice('Bananas', 0.5, 1, 'each')! })).toBe(2)
    expect(shopPrice({ name: 'Peanut butter', amount: 14, unit: 'tbsp' })).toBeCloseTo((14 * 16 * 0.73) / 100, 2)
    expect(shopPrice({ name: 'Whole milk', amount: 2100, unit: 'ml' })).toBeCloseTo(2.3, 1)
    expect(shopPrice({ name: 'Birthday candles' })).toBeUndefined()
    expect(shopPrice({ name: 'Birthday candles' }, { 'birthday candles': ownPrice('Birthday candles', 3, 1, 'each')! })).toBe(3)
  })
  it('milk for a shake and milk for a meal have one price', () => { expect(keyOf('Whole milk')).toBe(keyOf('2% milk, warm')); expect(ownPrice('Whole milk', 4, 1, 'gallon')!.g).toBeCloseTo(3904, -1) })
  it('offers the measures of a price tag and refuses nonsense', () => {
    expect(priceUnits('Whole milk', 'ml', 'imperial')).toContain('gallon'); expect(priceUnits('Rice', 'g', 'metric')[0]).toBe('kg'); expect(priceUnits('Eggs', 'piece', 'imperial')[0]).toBe('each')
    for (const [a, b] of [[0, 1], [NaN, 1], [3, 0], [5000, 1]]) expect(ownPrice('rice', a, b, 'lb')).toBeUndefined()
    expect(ownText(ownPrice('rice', 3.5, 2, 'lb')!)).toBe('$3.50 for 2 lb')
  })
  it('writes dollars the short way', () => { expect([usd(2.44), usd(0.02), usd(54.4), usd(19.96)]).toEqual(['$2.40', '$0.10', '$54', '$20.00']) })
})

describe('the weekly limit', () => {
  const free = fillMenu(choose()), cost = weekCost(choose(), free)
  it('counts the meals and the shake, and a part of the limit for part of a week', () => {
    expect(cost.total).toBeCloseTo(cost.meals + cost.shake, 5); expect(cost.shake).toBeCloseTo(7 * shakePrice(LEAN), 5)
    expect(weekCost(choose({ limit: 70 }, P, 4)).limit).toBeCloseTo(40, 5); expect(cost.limit).toBeUndefined(); expect(cost.over).toBe(0)
  })
  it('choose for me stays under it, with every meal planned and no less food', () => {
    for (const p of [P, { ...P, eats: 'vegan', dairyFree: true }, { ...P, age: 15, goal: 'max' }] as Profile[]) {
      const start = fillMenu(choose({}, p)), limit = weekCost(choose({}, p), start).total * 0.85, c = choose({ limit }, p), m = fitLimit(c, fillMenu(c)), l = Object.values(m.days).flatMap((d) => Object.values(d))
      expect(weekCost(c, m).over).toBe(0); expect(l).toHaveLength(28)
      for (const x of l) expect(mealFor(meal(x.id), p)).toBeTruthy()
      if (p.age > 18) for (const d of Object.values(m.days)) expect(Object.values(d).reduce((a, x) => a + x.kcal * x.n, 0)).toBeGreaterThan(2250 * 0.75)
    }
  })
  it('never swaps a meal they picked, and changes nothing without a limit', () => {
    const steak = [...meals].filter((m) => !m.snack && !m.dessert && m.items).sort((a, b) => mealPrice(b)! - mealPrice(a)!)[0], c = choose({ limit: 40 }), m = fitLimit(c, setPick(free, MON, 'dinner', pickOf(steak, 1, { mine: true })))
    expect(m.days[MON].dinner.id).toBe(steak.id); expect(fitLimit(choose(), free)).toBe(free)
  })
  it('says what to swap when it is over, and each swap saves what it says', () => {
    const c = { ...choose({ limit: cost.total * 0.8 }), menu: free }, l = swapIdeas(c)
    expect(l.length).toBeGreaterThan(0); expect(l.length).toBeLessThanOrEqual(3)
    for (const w of l) { expect(w.saves).toBeGreaterThanOrEqual(0.4); if (!Object.values(free.days).flatMap((d) => Object.values(d)).some((x) => x.left === w.date && x.id === w.from.id)) expect(weekCost(c, free).total - weekCost(c, swapIn(free, w)).total).toBeCloseTo(w.saves, 5) }
    expect(swapIdeas({ ...c, food: { ...c.food, limit: 500 } })).toEqual([])
  })
})

describe('the money question', () => {
  it('comes on the first Sunday of the month, once', () => {
    expect([firstSunday('2027-01-20'), firstSunday('2026-11-01'), firstSunday('2027-02-28')]).toEqual(['2027-01-03', '2026-11-01', '2027-02-07'])
    expect([moneyDue('2027-01-02'), moneyDue('2027-01-03'), moneyDue('2027-01-17')]).toEqual([false, true, false])
    const m = { feel: 'ok' as const, at: '2027-01-03' }
    expect([moneyDue('2027-01-03', m), moneyDue('2027-01-31', m), moneyDue('2027-02-07', m), moneyDue('2027-02-14', m)]).toEqual([false, false, true, true])
  })
  it('makes the meals cheaper the tighter it is, and a new budget answer wins', () => {
    const at = (feel: 'comfortable' | 'ok' | 'tight' | 'very') => weekCost(choose(), fillMenu(choose({ money: { feel, at: MON, was: 'medium' } }))).meals
    expect(at('very')).toBeLessThan(at('comfortable') * 0.85); expect(at('tight')).toBeLessThan(at('comfortable'))
    const first = (feel: 'comfortable' | 'very') => pickMeals(meals, P, { ...EMPTY_FOOD, money: { feel, at: MON, was: 'medium' } }).slice(0, 20).reduce((a, m) => a + mealPrice(m)!, 0)
    expect(first('very')).toBeLessThan(first('comfortable'))
    expect(thrift({ budget: 'low' }, { money: { feel: 'comfortable', at: MON, was: 'medium' } })).toBeGreaterThan(0); expect(thrift({ budget: 'low' }, { money: { feel: 'comfortable', at: MON, was: 'low' } })).toBe(0)
  })
  it('has the USDA number for every age', () => { expect(thriftyPlan({ age: 30, sex: 'male' })).toBe(74); expect(thriftyPlan({ age: 13, sex: 'female' })).toBe(52); expect(thriftyPlan({ age: 90, sex: 'male' })).toBe(62) })
})

describe('saved data', () => {
  it('keeps good values and drops the rest', () => {
    const good = { prices: { bananas: { usd: 0.7, n: 1, unit: 'lb', g: 453.592 } }, limit: 80, money: { feel: 'tight', at: '2027-01-03', was: 'low' } }
    expect(cleanFood(JSON.parse(JSON.stringify({ ...EMPTY_FOOD, ...good })))).toMatchObject(good)
    expect(cleanMoney({ prices: { x: { usd: -1, n: 1, unit: 'lb' }, y: 3, z: { usd: 1, n: 1, unit: 'cup' } }, limit: 'much', money: { feel: 'rich', at: 'now' } })).toEqual({})
  })
})
