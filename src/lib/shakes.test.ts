import { describe, expect, it } from 'vitest'
import { INGREDIENTS, SHAKES, shakeById } from '../data/shakes'
import { dayTarget } from './daytarget'
import { EMPTY_FOOD, addEntry, addShopping, cleanFood, dayOf, eaten, mealsFor, removeEntry, shakeEntry, shakeShopping, shopText, toggleMeal } from './food'
import { sanitizeState } from './sanitize'
import { GAP_WITHIN, canHave, capPowder, fillGap, maxFor, orderShakes, personalise, powderIn, recommend, swapIngredient, swapOptions, teenPowderOn, totals, withoutPowder, powderCap, powderToday } from './shakes'
import type { Profile } from './types'

const p = { name: 'Sam', sex: 'male', age: 30, heightCm: 180, weightKg: 80, goal: 'hard', level: 'intermediate', focus: 'both', daysPerWeek: 4, meals: 4, dislikes: '', dairyFree: false, appetite: 'normal', budget: 'medium', equipment: ['barbell'], injuries: [] } as unknown as Profile
const of = (id: string) => shakeById(id)!.amounts

describe('shake maths', () => {
  it("Dan's shake is about 1,180 kcal and 82 g protein", () => {
    const t = totals(of('hard'))
    expect(Math.abs(t.kcal - 1180)).toBeLessThan(15); expect(Math.abs(t.protein - 82)).toBeLessThan(2)
  })
  it('the other shakes land near the table in CLAUDE.md', () => {
    const want: Record<string, [number, number]> = { lean: [650, 60], full: [800, 38], budget: [900, 35], 'dairy-free': [830, 65], bed: [580, 55] }
    for (const [id, [k, g]] of Object.entries(want)) { const t = totals(of(id)); expect(Math.abs(t.kcal - k), id).toBeLessThan(40); expect(Math.abs(t.protein - g), id).toBeLessThan(7) }
  })
  it('calories match the protein, carbs and fat in every ingredient', () => {
    for (const x of Object.values(INGREDIENTS)) expect(Math.abs(x.kcal - (4 * x.protein + 4 * x.carbs + 9 * x.fat)) / Math.max(1, x.kcal), x.id).toBeLessThan(x.id === 'cocoa' ? 1 : 0.2)
  })
  it('every swap exists, and ignores amounts that are not numbers', () => {
    for (const x of Object.values(INGREDIENTS)) for (const s of x.swaps ?? []) expect(INGREDIENTS[s.id], s.id).toBeDefined()
    expect(totals({ whey: NaN, nope: 3, oats: 0 }).kcal).toBe(0)
  })
})
describe('fits the person', () => {
  it('a dairy-free user is never offered a dairy shake first, and no shake keeps dairy', () => {
    for (const goal of ['hard', 'lean', 'cut'] as const) for (const appetite of ['small', 'normal'] as const) for (const budget of ['low', 'high'] as const) for (const age of [15, 30]) {
      const q = { ...p, dairyFree: true, goal, appetite, budget, age }
      const first = orderShakes(q, recommend(q).id)[0]
      expect(first.id).toBe('dairy-free')
      for (const s of SHAKES) for (const id of Object.keys(personalise(s.amounts, q).amounts)) expect(INGREDIENTS[id].dairy, `${s.id} ${id}`).toBeFalsy()
    }
  })
  it('our own shakes have no protein powder under 18 until they use it, and never creatine', () => {
    for (const dairyFree of [true, false]) for (const s of SHAKES) {
      const q = { ...p, age: 16, dairyFree }, r = personalise({ ...s.amounts, creatine: 5 }, q)
      for (const id of Object.keys(r.amounts)) { expect(INGREDIENTS[id].adult, id).toBeFalsy(); for (const o of swapOptions(id, q)) expect(o.id).not.toBe('creatine') }
      expect(totals(r.amounts).protein).toBeGreaterThan(20)
    }
  })
  it('ages 14 to 17 can have two scoops of plain powder a day, and never creatine', () => {
    for (const age of [14, 17]) for (const dairyFree of [true, false]) for (const s of SHAKES) {
      const q = { ...p, age, dairyFree, teenPowder: true }, r = personalise({ ...s.amounts, creatine: 5 }, q)
      expect(powderIn(r.amounts), `${s.id} ${age}`).toBeLessThanOrEqual(2)
      expect(r.amounts.creatine).toBeUndefined()
      expect(powderIn(withoutPowder(r.amounts, q))).toBe(0)
    }
    expect(personalise(of('hard'), { ...p, age: 15, teenPowder: true }).amounts.whey).toBe(2)
    expect(powderIn(capPowder({ whey: 0.5, casein: 1, 'pea-protein': 1 }, { age: 16 }))).toBe(2)
    expect([13, 14, 17, 18].map((age) => powderCap({ age }))).toEqual([1, 2, 2, Infinity])
    // counted over the whole day: 2 in one shake, or 1 and 1, and then real food
    const t = { ...p, age: 16, teenPowder: true }
    expect(powderToday({ whey: 2 }, t, 0).whey).toBe(2); expect(powderToday({ whey: 1 }, t, 1).whey).toBe(1); expect(powderToday({ whey: 2 }, t, 1).whey).toBe(1)
    expect(powderIn(powderToday({ whey: 1 }, t, 2))).toBe(0); expect(powderToday({ whey: 4 }, { age: 30 }, 6)).toEqual({ whey: 4 })
    expect(capPowder({ whey: 2 }, { age: 18 })).toEqual({ whey: 2 })
    for (const id of ['whey', 'casein', 'pea-protein']) expect(INGREDIENTS[id].protein * maxFor(INGREDIENTS[id], { age: 16 })).toBeLessThanOrEqual(50)
  })
  it('from 14 powder can be added without a parent, under 14 only after their OK, and the first shake is real food', () => {
    for (const id of ['whey', 'casein', 'pea-protein']) {
      for (const age of [14, 15, 17, 18]) expect(canHave(INGREDIENTS[id], { age }), `${id} ${age}`).toBe(true)
      expect(canHave(INGREDIENTS[id], { age: 13 })).toBe(false); expect(canHave(INGREDIENTS[id], { age: 13, teenPowder: true })).toBe(true)
    }
    expect(powderIn(personalise(of('hard'), { ...p, age: 13, teenPowder: true }).amounts)).toBe(1)
    for (const age of [13, 14, 17]) expect(canHave(INGREDIENTS.creatine, { age, teenPowder: true })).toBe(false)
    expect(teenPowderOn({ age: 18, teenPowder: true })).toBe(false)
    expect(powderIn(of(recommend({ ...p, age: 16 }).id))).toBe(0)
  })
  it('protein powder and milk come first for everyone who can have powder, on screen and in the shopping list', () => {
    for (const q of [p, { ...p, dairyFree: true }, { ...p, age: 16, teenPowder: true }, { ...p, age: 15, teenPowder: true, dairyFree: true }]) {
      expect(powderIn(personalise(of(recommend(q).id), q).amounts), JSON.stringify(q)).toBeGreaterThan(0)
      for (const s of SHAKES) {
        const a = personalise(s.amounts, q).amounts, groups = Object.keys(a).map((id) => (INGREDIENTS[id].powder ? 0 : INGREDIENTS[id].group === 'base' ? 1 : 2))
        expect(groups, s.id).toEqual([...groups].sort())
        expect(shakeShopping(a, 7).map((x) => x.name)).toEqual(Object.keys(a).map((id) => INGREDIENTS[id].name))
      }
    }
    expect(Object.keys(personalise(of('hard'), p).amounts).slice(0, 2)).toEqual(['whey', 'whole-milk'])
    expect(Object.keys(personalise(of('hard'), { ...p, age: 13 }).amounts)[0]).toBe('whole-milk')
  })
  it('swaps disliked foods, or leaves them out', () => {
    const r = personalise(of('hard'), { ...p, dislikes: 'Bananas, peanut butter and honey' })
    expect(r.amounts).toMatchObject({ 'almond-butter': 2, 'maple-syrup': 2, mango: 75 })
    expect(r.amounts.banana).toBeUndefined()
    expect(personalise(of('bed'), { ...p, dislikes: 'chocolate' }).amounts.cocoa).toBeUndefined()
    expect(canHave(INGREDIENTS.oats, { dislikes: 'goats' })).toBe(true)
  })
  it('swapping whey for tofu without dairy keeps the protein close', () => {
    const a = swapIngredient({ whey: 1 }, 'whey', 'silken-tofu')
    expect(a).toEqual({ 'silken-tofu': 150 })
  })
})
describe('fill my gap', () => {
  it('lands within 50 kcal for every shake and any gap', () => {
    for (const s of SHAKES) for (const q of [p, { ...p, dairyFree: true }, { ...p, age: 15 }]) {
      const a = personalise(s.amounts, q).amounts
      for (let gap = 100; gap <= 3900; gap += 37) {
        const r = fillGap(a, gap)!
        expect(Math.abs(r.kcal - gap), `${s.id} ${gap} ${q.age}`).toBeLessThanOrEqual(GAP_WITHIN)
        for (const [id, n] of Object.entries(r.amounts)) expect(n).toBeLessThanOrEqual(INGREDIENTS[id].max)
      }
    }
  })
  it('has nothing to do without a gap', () => { expect(fillGap(of('hard'), 40)).toBeUndefined(); expect(fillGap(of('hard'), NaN)).toBeUndefined(); expect(fillGap({}, 500)).toBeUndefined() })
})
describe('the day', () => {
  const week = { logs: [], weeks: {}, moves: {}, sessions: {}, programStart: '2026-12-21' }
  const target = dayTarget(week, p, '2026-12-22')
  it('meals plus the shake add up to the target', () => {
    expect(target.kcal).toBeGreaterThan(2500)
    const shake = totals(of('hard'))
    for (const n of [2, 3, 4, 5, 6]) {
      const m = mealsFor(target, shake, n)
      expect(m).toHaveLength(n)
      expect(Math.abs(m.reduce((x, y) => x + y.kcal, 0) + shake.kcal - target.kcal)).toBeLessThan(40)
      expect(Math.abs(m.reduce((x, y) => x + y.protein, 0) + shake.protein - target.protein)).toBeLessThan(5)
    }
    expect(mealsFor({ kcal: 500, protein: 20 }, shake, 3).every((x) => x.kcal === 0 && x.protein === 0)).toBe(true)
  })
  it('ticks and unticks, logs and removes', () => {
    const m = mealsFor(target, undefined, 3)[0], d = '2026-12-22'
    let f = toggleMeal(EMPTY_FOOD, d, m)
    f = addEntry(f, d, shakeEntry('Hard gainer', of('hard')), 5); f = addEntry(f, d, shakeEntry('Hard gainer', of('hard')), 5)
    expect(new Set(dayOf(f, d).log.map((x) => x.id)).size).toBe(2)
    expect(eaten(dayOf(f, d)).kcal).toBeCloseTo(m.kcal + 2 * Math.round(totals(of('hard')).kcal))
    f = removeEntry(toggleMeal(f, d, m), d, dayOf(f, d).log[0].id)
    expect(eaten(dayOf(f, d)).protein).toBe(Math.round(totals(of('hard')).protein))
  })
  it('the shopping list adds up the same things and rounds up whole ones', () => {
    const f = addShopping(addShopping(EMPTY_FOOD, shakeShopping(of('lean'), 7)), shakeShopping(of('lean'), 7))
    const b = f.shopping.find((x) => x.name === 'Banana')!
    expect(f.shopping).toHaveLength(5); expect(b.amount).toBe(7)
    expect(shopText({ ...b, amount: 3.5 }, 'metric')).toBe('4')
    expect(addShopping(EMPTY_FOOD, [{ name: '  ' }]).shopping).toEqual([])
  })
  it('saved food survives a reload, and damage never breaks it', () => {
    const f = { ...addShopping(addEntry(toggleMeal(EMPTY_FOOD, '2026-12-22', mealsFor(target, undefined)[0]), '2026-12-22', shakeEntry('A', of('bed'))), [{ name: 'Eggs' }]), shake: { from: 'bed', amounts: of('bed') }, favs: [{ id: 'f', name: 'Mine', amounts: of('lean') }] }
    expect(sanitizeState({ food: JSON.parse(JSON.stringify(f)) }).food).toEqual(f)
    for (const bad of [5, null, { days: 3, favs: {}, shopping: 'x' }, { days: { '2026-12-22': { meals: [1], log: [{ kcal: 'a' }] }, x: {} }, shake: { from: 1 } }]) {
      const c = cleanFood(bad)
      expect(eaten(dayOf(c, '2026-12-22')).kcal).toBe(0); expect(c.favs).toEqual([]); expect(c.shopping).toEqual([])
    }
    expect('food' in sanitizeState({})).toBe(false)
  })
})
