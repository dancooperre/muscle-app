/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Library } from '../data/library'
import { ALLERGEN_IDS, safeFor } from './allergens'
import { cleanFood, EMPTY_FOOD } from './food'
import { byId } from './foods'
import { cleanHave } from './have'
import { asLines, dropHave, gapText, haveOf, makePlates, matchMeals, notForYou, plateName, plateSafe, plateSteps, proteinFor, putHave, readHave, roleOf, sortStock, stockOf, useUp as used, type Stock, type Want } from './makemeal'
import { mealTotal } from './mealtext'
import type { Profile } from './types'

const lib = JSON.parse(readFileSync('src/data/library.json', 'utf8')) as Library
const adult: Partial<Profile> = { age: 30, goal: 'lean' }
const has = (t: string): Stock[] => readHave(t).found
const want = (kcal: number, protein: number, slot = 'dinner', more: Partial<Want> = {}): Want => ({ kcal, protein, slot, goal: 'lean', ...more })
const KITCHEN = 'chicken breast, ground beef, salmon, eggs, tofu, black beans, rice, pasta, potatoes, whole-wheat bread, oats, milk, greek yogurt, cheddar cheese, butter, peanut butter, almonds, broccoli, spinach, tomato, banana, blueberries, olive oil, avocado'

describe('reading what they have', () => {
  it('keeps an amount only when they said one', () => {
    const { found, which } = readHave('I have chicken, 4 eggs, rice and flibberwurst')
    expect(found.map((s) => [s.food.name, s.food.as, s.grams])).toEqual([['Chicken', 'Chicken breast', undefined], ['Egg', undefined, 200], ['Rice', 'White rice', undefined], ['Flibberwurst', undefined, undefined]])
    expect(found[3].food.unknown).toBe(true); expect(which).toEqual([])
    expect(has('oats')[0].food.as).toBe('Oats, dry')
  })
  it('is saved, goes down when they eat it, and survives a damaged save', () => {
    const [egg, rice] = has('4 eggs, rice')
    let f = putHave(putHave(EMPTY_FOOD, haveOf(egg)), haveOf(rice))
    f = cleanFood(JSON.parse(JSON.stringify(f)))
    expect(stockOf(f).map((s) => [s.food.name, s.grams])).toEqual([['Egg', 200], ['Rice', undefined]])
    f = used(f, [{ food: egg.food, grams: 100 }, { food: rice.food, grams: 150 }])
    expect(f.have).toEqual([{ id: egg.food.id, grams: 100 }, haveOf(rice)])
    expect(used(f, [{ food: egg.food, grams: 100 }]).have).toEqual([haveOf(rice)])
    expect(dropHave(f, rice.food.id).have).toHaveLength(1)
    expect(cleanHave([null, 4, { id: '' }, { id: 'a', grams: -3 }, { id: 'a' }])).toEqual([{ id: 'a' }])
    expect(cleanHave('x')).toBeUndefined()
    expect(stockOf({ have: [{ id: 'gone' }], products: [], recipes: [] })).toEqual([])
  })
})

describe('the meal', () => {
  it('lands on the calories and the protein, for small and large meals', () => {
    for (const [t, kcal, protein, slot] of [['chicken breast, rice, broccoli, olive oil', 700, 45, 'dinner'], ['eggs, bread, banana, milk, peanut butter', 500, 30, 'breakfast'], ['oats, greek yogurt, blueberries, almonds', 600, 35, 'breakfast'], [KITCHEN, 400, 25, 'lunch'], [KITCHEN, 1200, 70, 'dinner'], [KITCHEN, 300, 20, 'snack']] as const) {
      const [x] = makePlates(has(t), want(kcal, protein, slot), adult)
      expect(Math.abs(x.kcal - kcal), `${t} ${x.kcal}`).toBeLessThanOrEqual(kcal * 0.05)
      expect(x.protein, t).toBeGreaterThanOrEqual(protein * 0.95)
      expect(x.kcal).toBe(mealTotal(asLines(x.lines)).kcal)
    }
  })
  it('never uses more than there is', () => {
    const [x] = makePlates(has('2 eggs, rice'), want(900, 50), adult, true)
    expect(x.lines.find((l) => l.food.name === 'Egg')!.grams).toBeLessThanOrEqual(100)
  })
  it('adds at most two small things, and nothing when they say so', () => {
    for (const t of ['rice', 'apple', 'tomato, cucumber', 'chicken breast', KITCHEN]) {
      for (const x of makePlates(has(t), want(600, 40), adult)) { expect(x.lines.filter((l) => l.add).length).toBeLessThanOrEqual(2); expect(x.lines.some((l) => !l.add)).toBe(true) }
      for (const x of makePlates(has(t), want(600, 40), adult, true)) expect(x.lines.some((l) => l.add)).toBe(false)
    }
    expect(makePlates([], want(600, 40), adult)).toEqual([])
  })
  it('never buys what does the same work as something at home', () => {
    for (const protein of [20, 30, 45]) for (const x of makePlates(has('chicken, rice, 4 eggs, broccoli'), want(650, protein, 'lunch'), adult)) expect(x.lines.some((l) => l.add && ['protein', 'veg', 'starch', 'bread'].includes(roleOf(l.food)!) && !x.lines.some((y) => !y.add && roleOf(y.food) === roleOf(l.food))), plateName(x.lines)).toBe(false)
    expect(plateName(makePlates(has('chicken, rice, 4 eggs, broccoli'), want(650, 20, 'lunch'), adult)[0].lines)).toMatch(/^Chicken/)
  })
  it('says so when the food is not enough', () => {
    const [x] = makePlates(has('2 eggs, 1 tomato'), want(900, 50), adult, true)
    expect(gapText(x, 900, false)).toMatch(/kcal under/)
    expect(gapText(x, 900, true)).not.toMatch(/\d|kcal/)
    expect(gapText({ kcal: 690 }, 700, false)).toBeUndefined()
  })
  it('shows different meals, and never fish with oats', () => {
    const all = makePlates(has(KITCHEN), want(700, 45), adult)
    expect(all.length).toBe(3)
    expect(new Set(all.map((x) => plateName(x.lines))).size).toBe(3)
    for (const x of all) expect(x.lines.some((l) => roleOf(l.food) === 'protein') && x.lines.some((l) => roleOf(l.food) === 'cereal')).toBe(false)
  })
  it('keeps every allergy and every way of eating, also in what it adds', () => {
    for (const a of ALLERGEN_IDS) for (const t of [KITCHEN, 'rice']) {
      const p = { ...adult, allergies: [a] }
      for (const x of makePlates(has(t), want(650, 40), p)) { expect(plateSafe(x, p), a).toBe(true); for (const l of x.lines) expect(safeFor(l.food.name, p), `${a} ${l.food.name}`).toBe(true) }
    }
    for (const eats of ['fish', 'vegetarian', 'vegan'] as const) {
      const p = { ...adult, eats }, list = makePlates(has(KITCHEN), want(650, 35), p)
      expect(list.length, eats).toBeGreaterThan(0)
      for (const x of list) expect(x.lines.some((l) => /chicken|beef/i.test(l.food.name) || (eats === 'vegan' && /egg|milk|yogurt|cheese|butter$/i.test(l.food.name) && !/peanut|soy/i.test(l.food.name)))).toBe(false)
    }
  })
  it('leaves out powder, alcohol and candy, and says why', () => {
    const f = (n: string) => [...byId.values()].find((x) => x.name === n)!
    expect(notForYou(f('Whey protein powder'), { age: 30 })).toMatch(/shake/)
    expect(notForYou(f('Whey protein powder'), { age: 15 })).toBeTruthy()
    for (const x of [...byId.values()].filter((y) => y.cat === 'alcohol')) expect(notForYou(x, { age: 40 })).toBeTruthy()
    expect(notForYou(f('Whole milk'), { age: 30, allergies: ['milk'] })).toMatch(/may have milk/)
    expect(sortStock([{ food: f('Cola') }, { food: f('Egg') }], adult).use.map((s) => s.food.name)).toEqual(['Egg'])
  })
  it('scales the protein with the calories of their plan', () => {
    expect(proteinFor(400, { kcal: 800, protein: 50 })).toBe(25)
    expect(proteinFor(2000, { kcal: 800, protein: 50 })).toBe(75)
  })
  it('gives the safe temperature for meat, fish and eggs', () => {
    const steps = (t: string) => plateSteps({ lines: has(t).map((s) => ({ food: s.food, grams: 100 })) }).join(' ')
    expect(steps('chicken breast')).toMatch(/165 F/); expect(steps('ground turkey')).toMatch(/165 F/); expect(steps('ground beef')).toMatch(/160 F/)
    expect(steps('steak')).toMatch(/145 F.*3 minutes/); expect(steps('salmon')).toMatch(/145 F/); expect(steps('eggs')).toMatch(/firm/)
    // every meat and fish on our list gets a line about cooking or heating, unless it is sold ready to eat
    for (const f of byId.values()) if ((f.cat === 'protein' || f.cat === 'fish') && roleOf(f)) {
      const s = plateSteps({ lines: [{ food: f, grams: 100 }] }).join(' ')
      if (!/deli|canned|jerky|smoked|salad|pepperoni|salami|lox|mortadella|bologna|pastrami|liverwurst|imitation|sardines/i.test(f.name)) expect(s, f.name).toMatch(/\d{3} F|firm|steaming/)
    }
  })
})

describe('meals of the library', () => {
  it('fit the calories and need at most two more things', () => {
    const l = matchMeals(lib.meals, has('chicken breast, rice, broccoli, carrots, eggs, black beans, salsa, avocado'), want(700, 45), adult, EMPTY_FOOD)
    expect(l.length).toBeGreaterThan(1)
    for (const x of l) { expect(x.need.length).toBeLessThanOrEqual(2); expect(Math.abs(x.m.kcal * x.n - 700)).toBeLessThanOrEqual(105) }
  })
  it('leave out what someone can not have, and say when there is little of it', () => {
    const p = { ...adult, allergies: ['soy' as const] }
    for (const x of matchMeals(lib.meals, has(KITCHEN), want(650, 40), p, EMPTY_FOOD)) expect(x.m.contains).not.toContain('soy')
    const few = has('chicken breast, rice, broccoli').map((s) => ({ ...s, grams: 10 }))
    expect(matchMeals(lib.meals, few, want(650, 40), adult, EMPTY_FOOD).every((x) => x.low.length > 0)).toBe(true)
  })
  it('know that a less usual sauce is there too', () => {
    const need = (t: string) => matchMeals(lib.meals, has(t), want(700, 45), adult, EMPTY_FOOD, 400).flatMap((x) => x.need)
    const base = 'chicken thighs, steak, rice, broccoli, garlic, ginger, green onions, eggs, '
    expect(need(base).some((x) => /gochujang|oyster sauce/i.test(x))).toBe(true)
    expect(need(`${base}gochujang, oyster sauce`).some((x) => /gochujang|oyster sauce/i.test(x))).toBe(false)
  })
  it('give people under 18 one serving', () => {
    for (const x of matchMeals(lib.meals, has(KITCHEN), want(900, 50), { age: 15 }, EMPTY_FOOD)) expect(x.n).toBe(1)
  })
})
