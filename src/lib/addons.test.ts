import { describe, expect, it } from 'vitest'
import { ADDONS, ANYTHING } from '../data/addons'
import { FOODS } from '../data/foods'
import { addOf, addonsFor, askAbout, asksFor, changeAdd, chipsFor, lastAdds, madeIt, nothingElse, putOn, withText } from './addons'
import { cleanFood, dayOf, EMPTY_FOOD, type FoodEntry, type FoodState } from './food'
import { mealName, mealTotal, readMeal } from './mealtext'
import { changePieces } from './pieces'
import type { Profile } from './types'

const P = { age: 30, sex: 'male', goal: 'lean', allergies: [], dislikes: '', dairyFree: false } as unknown as Profile, KID = { ...P, age: 15 }
const DAY = '2026-12-30', by = (n: string) => FOODS.find((f) => f.name === n)!
const cheese = FOODS.find((f) => /^Cheddar/.test(f.name))!, avocado = FOODS.find((f) => /^Avocado/.test(f.name))!
const taco: FoodEntry = { id: 'a', name: 'Beef taco', kind: 'food', food: 'taco', at: 1, kcal: 200, protein: 10, fiber: 2 }
const day = (...log: FoodEntry[]): FoodState => ({ ...EMPTY_FOOD, days: { [DAY]: { ...dayOf(EMPTY_FOOD, DAY), log } } }), first = (f: FoodState) => f.days[DAY].log[0]

describe('what it asks', () => {
  it('only offers foods we have', () => { for (const k of [...ADDONS, ANYTHING]) for (const [name, g] of k.adds) { expect(by(name), `${k.id}: ${name}`).toBeTruthy(); expect(g).toBeGreaterThan(0) } })
  it('asks for a taco, a burger, a salad and trail mix, and not for an apple', () => {
    for (const x of ['chicken taco', '2 tacos', 'a burger', 'Cheeseburger', 'salad', 'trail mix', 'pizza', 'sandwich', 'snack']) expect(addonsFor(x), x).toBeTruthy()
    for (const x of ['Apple', 'Milk, whole', 'Chicken breast', 'Hard-boiled egg']) expect(asksFor(x), x).toBeUndefined()
  })
  it('never offers an allergy', () => { const k = addonsFor('chicken taco')!, l = chipsFor(k, { ...P, allergies: ['milk'] } as Profile); expect(l.length).toBeGreaterThan(3); expect(l.some((x) => /cheese|cream/i.test(x.food.name))).toBe(false) })
  it('stops asking about a food after two times nothing', () => { let f = day(taco); expect(askAbout(f, taco)).toBe(true); f = nothingElse(nothingElse(f, taco), taco); expect(askAbout(f, taco)).toBe(false) })
})
describe('what it adds', () => {
  const a = addOf(cheese, 28, P), b = addOf(avocado, 50, P)
  it('belongs to that food, and comes off again', () => {
    let f = putOn(day(taco), DAY, 'a', [a, b])
    expect(first(f).kcal).toBe(Math.round(200 + a.kcal + b.kcal))
    f = changeAdd(f, DAY, 'a', 0); expect(first(f).kcal).toBe(Math.round(200 + b.kcal))
    f = changeAdd(f, DAY, 'a', 0); expect(first(f)).toMatchObject({ kcal: 200, protein: 10 }); expect(first(f).base).toBeUndefined()
  })
  it('home-made counts only the parts', () => { const f = madeIt(putOn(day(taco), DAY, 'a', [a]), DAY, 'a', true); expect(first(f).kcal).toBe(Math.round(a.kcal)); expect(first(madeIt(f, DAY, 'a', false)).kcal).toBe(Math.round(200 + a.kcal)) })
  it('keeps no numbers under 18', () => expect(addOf(cheese, 28, KID)).toMatchObject({ kcal: 0, protein: 0 }))
  it('two tacos do not double the cheese', () => {
    const f = changePieces(putOn(day({ ...taco, piece: { of: 'Beef taco', one: 'taco', n: 1, kcal: 200, protein: 10 } }), DAY, 'a', [a]), DAY, 'a', 2)
    expect(first(f).kcal).toBe(Math.round(400 + a.kcal))
  })
  it('knows the last time, and survives a restart', () => {
    const f = putOn(day(taco, { ...taco, id: 'b' }), DAY, 'a', [a])
    expect(lastAdds(f, { ...taco, id: 'b' })).toEqual([a])
    const back = first(cleanFood(JSON.parse(JSON.stringify(f)))!); expect(back.adds).toEqual([a]); expect(back.kcal).toBe(first(f).kcal)
  })
  it('says it in words', () => expect(withText([{ name: 'Salsa' }, { name: 'Guacamole' }])).toBe('With salsa and guacamole'))
})
describe('a meal in their own words', () => {
  it('a chicken taco has chicken in it, and keeps its name with what was on it', () => {
    const l = readMeal('chicken taco'); expect(l.some((x) => /chicken/i.test(x.food?.name ?? ''))).toBe(true)
    const said = l[0].dish!, more = [...l, { text: cheese.name, food: cheese, grams: 28, on: said }]
    expect(mealTotal(more).kcal).toBeGreaterThan(mealTotal(l).kcal); expect(mealName(more)).toMatch(/taco with /)
  })
  it('counts only the parts of something they made', () => { const l = [{ text: 'my mix', food: undefined, grams: 0, own: true as const }, { text: cheese.name, food: cheese, grams: 28, on: 'my mix' }]; expect(mealTotal(l as never).kcal).toBe(mealTotal([l[1]] as never).kcal) })
})
