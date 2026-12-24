import { describe, expect, it } from 'vitest'
import { FOODS } from '../data/foods'
import data from '../data/library.json'
import type { Meal } from '../data/library'
import { PIECES } from '../data/pieces'
import { eatFood } from './again'
import { eatDish, grabList } from './bites'
import { EMPTY_FOOD, cleanFood, dayOf, eaten, saveProduct } from './food'
import { sizeOf } from './library'
import { changePieces, foodPiece, piecesText, stepPiece } from './pieces'
import { badNumbers, guessOne, looksLike, somethingFood } from './something'
import type { Profile } from './types'

const meals = data.meals as unknown as Meal[], DAY = '2026-12-24', adult = { age: 30 }, teen = { age: 15 }
const food = (n: string) => FOODS.find((f) => f.name === n)!
const brownies = meals.find((m) => m.id === 'd006')!, bites = meals.find((m) => m.id === 'x009')!

describe('what one piece is', () => {
  it('is known for every snack and dessert we have a recipe for', () => {
    const list = meals.filter((m) => ['snack', 'dessert'].includes(sizeOf(m)))
    expect(list.filter((m) => !PIECES[m.id]).map((m) => `${m.id} ${m.name}`)).toEqual([])
    for (const id of Object.keys(PIECES)) expect(meals.some((m) => m.id === id), id).toBe(true)
  })
  it('agrees with a count in the recipe steps', () => {
    for (const m of meals.filter((x) => PIECES[x.id])) {
      const t = m.steps.join(' '), many = /(?:One serving is|Serving =) (\d+)/.exec(t)
      if (many) expect(PIECES[m.id][1], m.name).toBe(Number(many[1]))
    }
  })
  it('is a word people use, with the right weight', () => {
    expect(foodPiece(food('Brownie'))).toEqual({ one: 'brownie', grams: 56 })
    expect(foodPiece(food('Chocolate chip cookies'))).toEqual({ one: 'cookie', grams: 15 })
    expect(foodPiece(food('Banana'))).toEqual({ one: 'medium banana', grams: 118 })
    expect(foodPiece(food('Avocado'))).toEqual({ one: 'avocado', grams: 200 })
    expect(foodPiece(food('Pretzels'))).toEqual({ one: 'handful', grams: 28 })
    for (const f of grabList('all', { ...adult } as Profile)) { const p = foodPiece(f); expect(p.grams, f.name).toBeGreaterThan(0); expect(p.one, f.name).toMatch(/^[a-z][a-z ]+$/) }
  })
  it('is said in plain words', () => {
    expect([0.25, 0.5, 1, 1.5, 3].map((n) => piecesText(n, 'brownie'))).toEqual(['a quarter of a brownie', 'half a brownie', '1 brownie', '1½ brownies', '3 brownies'])
    expect(piecesText(0.5, 'apple')).toBe('half an apple')
  })
})

describe('changing what they logged', () => {
  it('steps down to nothing and up again', () => {
    const down: number[] = []; for (let n = 2.5; n > 0; n = stepPiece(n, false)) down.push(n)
    expect(down).toEqual([2.5, 1.5, 1, 0.5, 0.25]); expect([0.25, 0.5, 1, 1.5].map((n) => stepPiece(n, true))).toEqual([0.5, 1, 2, 2.5])
  })
  it('the numbers of the day follow, for a recipe and for a food', () => {
    let f = eatDish(EMPTY_FOOD, DAY, brownies, 3, adult)
    f = eatFood(f, DAY, food('Brownie'), 112, adult, 'imperial', true)
    const [a, b] = dayOf(f, DAY).log, fiber = a.fiber!
    f = changePieces(f, DAY, a.id, 0.5); f = changePieces(f, DAY, b.id, 1)
    const l = dayOf(f, DAY).log
    expect(l[0]).toMatchObject({ name: 'Fudgy black bean brownies, half a brownie', kcal: Math.round(brownies.kcal / 2) }); expect(l[0].fiber).toBeCloseTo(fiber / 6)
    expect(l[1]).toMatchObject({ name: 'Brownie', grams: 56, kcal: 227 })
    expect(eaten(dayOf(f, DAY)).kcal).toBe(l[0].kcal + 227)
    expect(dayOf(changePieces(f, DAY, a.id, 0), DAY).log).toHaveLength(1)
  })
  it('works for a serving of three, and for something logged before this update', () => {
    let f = eatDish(EMPTY_FOOD, DAY, bites, 1, adult); const x = dayOf(f, DAY).log[0]
    expect(x.name).toBe('Cocoa energy bites, 3 energy bites')
    f = changePieces(f, DAY, x.id, 1); expect(dayOf(f, DAY).log[0].kcal).toBe(Math.round(bites.kcal / 3))
    const old = { ...EMPTY_FOOD, days: { [DAY]: { meals: {}, log: [{ id: 'a', name: 'Toast', kind: 'quick' as const, at: 1, kcal: 200, protein: 8 }] } } }
    expect(dayOf(changePieces(old, DAY, 'a', 0.5), DAY).log[0]).toMatchObject({ kcal: 100, protein: 4, name: 'Toast, half a serving' })
  })
  it('keeps only words under 18, and survives saving', () => {
    let f = eatFood(EMPTY_FOOD, DAY, food('Brownie'), 28, teen, 'imperial', true); const x = dayOf(f, DAY).log[0]
    expect(x).toMatchObject({ name: 'Brownie, half a brownie', kcal: 0, protein: 0 })
    f = cleanFood(JSON.parse(JSON.stringify(changePieces(f, DAY, x.id, 2))))
    expect(dayOf(f, DAY).log[0]).toMatchObject({ name: 'Brownie, 2 brownies', kcal: 0, piece: { n: 2, one: 'brownie' } })
  })
})

describe('something that is not on the list', () => {
  it('gets an estimate from the food it looks like', () => {
    expect(looksLike("grandma's brownie", adult)).toMatchObject({ kcal: 227, one: 'brownie' }); expect(looksLike('zzqx', adult)).toBeUndefined()
    expect([guessOne('lemon cake'), guessOne('oat bar'), guessOne('oreo cookies'), guessOne('mochi')]).toEqual(['slice', 'bar', 'cookie', 'piece'])
  })
  it('is saved with its own numbers, also a big one, and never shows a weight we made up', () => {
    const x = somethingFood('Giant sundae', 'bowl', 1450, 22, true)
    const f = cleanFood(JSON.parse(JSON.stringify(eatFood(saveProduct(EMPTY_FOOD, x), DAY, x, x.grams * 0.5, adult, 'imperial', true))))
    expect(f.products[0]).toMatchObject({ name: 'Giant sundae', noSize: true, cat: 'sweet' }); expect(dayOf(f, DAY).log[0]).toMatchObject({ kcal: 725, protein: 11 }); expect(f.usual[x.id]).toBeCloseTo(x.grams / 2)
  })
  it('says so when nobody knows the calories, and stops odd numbers', () => {
    expect(somethingFood('Mystery cake', 'slice', undefined, undefined, true)).toMatchObject({ noKcal: true, per: { kcal: 0 } })
    expect(badNumbers(200, 90)).toBeTruthy(); expect(badNumbers(Number.NaN, undefined)).toBeTruthy(); expect(badNumbers(200, 5)).toBeUndefined(); expect(badNumbers(undefined, undefined)).toBeUndefined()
  })
})
