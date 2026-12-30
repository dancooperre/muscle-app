import { describe, expect, it } from 'vitest'
import { ADDONS } from '../data/addons'
import { FOODS, type Food } from '../data/foods'
import { INGREDIENTS } from '../data/shakes'
import { addOf, chipsFor, madeIt, putOn } from './addons'
import { eatFood } from './again'
import { fromOff } from './barcode'
import { canReplace } from './exact'
import { addEntry, cleanFood, dayOf, eatPlanned, EMPTY_FOOD, hadPowder, logMeal, planFood, removeEntry, type FoodState } from './food'
import { entryFor } from './foods'
import { drinkMade, overCap, overWith } from './madeshake'
import { mealScoops, readMeal, textScoops } from './mealtext'
import { fromFood, judge } from './ownfood'
import { eatPast, pastFoods } from './past'
import { changePieces } from './pieces'
import { isPowderFood, scoopsOf } from './powder'
import { recipeFood } from './recipe'
import { scanToShake } from './scanadd'
import { drinkShake } from './shakebook'
import { canHave, powderIn } from './shakes'
import { teenLook } from './teenscan'
import type { Profile } from './types'

const D = '2026-12-30', P = { age: 30, goal: 'lean', allergies: [], dislikes: '', dairyFree: false } as unknown as Profile
const teen = { ...P, age: 16 } as Profile, kid = { ...P, age: 13 } as Profile, kidOk = { ...kid, teenPowder: true } as Profile
// labels are made up, in the shape Open Food Facts sends them
const off = (name: string, protein: number, kcal: number, serving?: [string, number], tags: string[] = []): Food => fromOff('0123456789012', { product: { product_name: name, categories_tags: tags, nutriments: { 'energy-kcal_100g': kcal, proteins_100g: protein, carbohydrates_100g: 10, fat_100g: 4 }, ...(serving ? { serving_size: serving[0], serving_quantity: serving[1] } : {}) } }, 1)!
const whey = FOODS.find((f) => f.name === 'Whey protein powder')!, by = (n: string) => FOODS.find((f) => f.name === n)!
const ghost = off('Ghost Whey, Cereal Milk', 69, 370, ['1 scoop (36 g)', 36]), unknown = off('Double Rich Chocolate, Acme', 76, 390, ['1 scoop (32 g)', 32]), shake = off('Chocolate protein shake', 10, 57, ['1 bottle (330 ml)', 330], ['en:beverages'])
const smoothie = (f: FoodState = EMPTY_FOOD) => addEntry(f, D, { name: 'Smoothie', kind: 'food', kcal: 0, protein: 0 }, 5)

describe('what is a protein powder', () => {
  it('is any brand, by its label', () => {
    for (const f of [whey, ghost, unknown, off('Ghost Vegan Protein, Peanut Butter Cereal Milk', 57, 380), off('Gold Standard, Double Rich Chocolate', 77, 390), off('Organic protein, vanilla, Orgain', 45, 330), off('Whey protein, Chips Ahoy', 66, 380), off('ISO100', 78, 375)]) expect(isPowderFood(f), f.name).toBe(true)
  })
  it('is not food with a lot of protein', () => {
    for (const f of [off('Protein chips, nacho', 59, 440, undefined, ['en:crisps']), off('Beef jerky', 55, 300), off('Protein bar', 33, 350), off('Whey protein bar', 30, 380), off('High protein milk', 5.4, 50, undefined, ['en:milks']), off('Dried cod', 63, 290, undefined, ['en:fishes']), off('Vital wheat gluten', 75, 370), off('Ghost pepper salsa', 1, 30), off('Greek yogurt', 10, 60)]) expect(scoopsOf(f, f.grams), f.name).toBe(0)
    expect(FOODS.filter((f) => scoopsOf(f, f.grams) > 0).map((f) => f.name).sort()).toEqual(['Nutrition shake, high protein', 'Whey protein powder'])
  })
  it('counts scoops from the label, or from the protein', () => {
    expect(scoopsOf(whey, 30)).toBe(1); expect(scoopsOf(whey, 90)).toBe(3); expect(scoopsOf(ghost, 72)).toBe(2)
    expect(scoopsOf(off('Whey isolate', 77, 370, ['2 scoops (62 g)', 62]), 62)).toBe(2)
    expect(scoopsOf(off('Whey isolate', 80, 370, ['1 scoop (70 g)', 70]), 70)).toBe(2.5) // a giant scoop is not one
    expect(scoopsOf(shake, 330)).toBe(1); expect(scoopsOf(off('Whey isolate', 80, 370), 30)).toBe(1)
  })
})
describe('the limit of the day counts all of it', () => {
  it('3 scoops as an add-on are 3 scoops', () => {
    let f = smoothie(); const id = f.days[D].log[0].id
    f = putOn(f, D, id, [addOf(whey, 90, teen)])
    expect(hadPowder(f, D)).toBe(3); expect(f.days[D].log[0].adds![0]).toMatchObject({ kcal: 0, protein: 0 })
    expect(hadPowder(cleanFood(JSON.parse(JSON.stringify(f))), D)).toBe(3) // also after a restart
    expect(hadPowder(madeIt(f, D, id, true), D)).toBe(3); expect(hadPowder(removeEntry(f, D, id), D)).toBe(0)
  })
  it('a brand on a food, a scan, a drink and a shake add up', () => {
    let f = smoothie(); f = putOn(f, D, f.days[D].log[0].id, [addOf(ghost, 36, teen)])
    expect(hadPowder(f, D)).toBe(1); expect(overWith(f, D, unknown, 32, teen)).toBeUndefined()
    f = eatFood(f, D, unknown, 32, teen, 'metric'); expect(hadPowder(f, D)).toBe(2)
    expect(overWith(f, D, whey, 30, teen)).toContain('Two scoops a day'); expect(overCap(f, D, shake, 330, teen)).toContain('Two scoops a day'); expect(overWith(f, D, whey, 30, P)).toBeUndefined()
    expect(overWith(f, D, by('Banana'), 100, teen)).toBeUndefined()
    // no scoops are left, so the shake is made without
    const g = drinkShake(f, { ...teen, teenPowder: true }, D, { id: 'x', name: 'Mine', amounts: { whey: 2, 'whole-milk': 300 } }); expect(hadPowder(g, D)).toBe(2)
    expect(hadPowder(drinkMade(f, D, shake, 330, teen), D)).toBe(3)
  })
  it('follows changes, plans and having it again', () => {
    const f = eatFood(EMPTY_FOOD, D, whey, 30, teen, 'metric'), id = f.days[D].log[0].id
    expect(hadPowder(changePieces(f, D, id, 3), D)).toBe(3)
    const planned = planFood(EMPTY_FOOD, [D], entryFor(whey, 60)); expect(hadPowder(eatPlanned(planned, D, planned.planned[D][0].id), D)).toBe(2)
    const m = logMeal(EMPTY_FOOD, '2026-12-29', 'breakfast', { kcal: 0, protein: 0, what: 'oats with my powder', powder: 1 }, 5)
    expect(hadPowder(cleanFood(JSON.parse(JSON.stringify(m))), '2026-12-29')).toBe(1)
    expect(hadPowder(eatPast(m, D, pastFoods(m, teen)[0], teen, 'metric', ['breakfast']), D)).toBe(1); expect(hadPowder(eatPast(m, D, pastFoods(m, teen)[0], teen, 'metric', []), D)).toBe(1)
  })
  it('counts it in a meal, also in their own words', () => {
    expect(mealScoops(readMeal('oatmeal and 2 scoops of whey protein powder'))).toBe(2)
    for (const [t, n] of [['2 scoops of Ghost whey', 2], ['eggs, toast and a scoop of protein powder', 1], ['oatmeal with two scoops of Ghost', 2], ['60 g whey', 2], ['vegan protein', 1], ['protein powder', 1], ['3 eggs and a chicken taco', 0], ['a protein bar', 0], ['ghost pepper wings', 0], ['Ghost energy drink', 0], ['a scoop of ice cream', 0], ['chicken for protein', 0]] as const) expect(textScoops(t), t).toBe(n)
  })
  it('counts a recipe with powder in it', () => { const f = recipeFood({ id: 'a', name: 'My oats', serves: 2, items: [{ name: whey.name, grams: 60, per: whey.per, cat: whey.cat }, { name: 'Oats', grams: 80, per: by('Oats, dry').per, cat: 'grain' }] }); expect(scoopsOf(f, f.grams)).toBe(1); expect(scoopsOf(f, f.grams * 2)).toBe(2) })
})
describe('what we offer', () => {
  const kind = ADDONS.find((k) => k.id === 'smoothie')!, has = (p: Profile, left?: number) => chipsFor(kind, p, [], left).some((x) => x.food.id === whey.id)
  it('never offers powder when no scoop is left, or without a parent under 14', () => { expect(has(teen, 2)).toBe(true); expect(has(teen, 0)).toBe(false); expect(has(kid, 1)).toBe(false); expect(has(kidOk, 1)).toBe(true); expect(has(P, Infinity)).toBe(true) })
  it('asks a parent for every brand under 14', () => {
    for (const f of [ghost, unknown, shake]) { expect(teenLook(f, kid).stop, f.name).toContain('ask a parent first'); expect(teenLook(f, kidOk).stop).toBeUndefined(); expect(teenLook(f, teen).stop).toBeUndefined(); expect(teenLook(f, teen).text).toContain('Two scoops') }
  })
})
describe('in the shake builder', () => {
  it('a tub of any brand goes in as the powder of our list', () => {
    expect(scanToShake(ghost, teen)).toMatchObject({ ours: true, ing: { id: 'whey' } }); expect(scanToShake(unknown, teen)).toMatchObject({ ing: { id: 'whey' } })
    expect(scanToShake(off('Ghost Vegan Protein, Peanut Butter Cereal Milk', 57, 380, ['1 scoop (35 g)', 35]), teen)).toMatchObject({ ing: { id: 'pea-protein' } })
    expect(scanToShake(ghost, kid)).toHaveProperty('no'); expect(scanToShake(shake, teen)).toHaveProperty('no'); expect(scanToShake(by('Banana'), teen)).toHaveProperty('ing')
    for (const t of ['Ghost', 'vegan protein', 'Gold Standard']) expect(judge(t, teen), t).toMatchObject({ kind: 'have', ing: { powder: true } })
    expect(judge('Double rich', teen, [unknown])?.kind).not.toBe('found')
  })
  it('one saved as their own before does not slip past the limit', () => { const x = fromFood(unknown); expect(canHave(x, teen)).toBe(false); expect(canHave(x, P)).toBe(true); expect(canHave(fromFood(by('Banana')), teen)).toBe(true) })
  it('a powder never takes the place of oats', () => { const l = canReplace(unknown); expect(l.length).toBeGreaterThan(0); expect(l.every((x) => INGREDIENTS[x.id].powder)).toBe(true) })
  it('adults keep what they had', () => { expect(scanToShake(unknown, P)).toMatchObject({ ours: false }); expect(powderIn({ whey: 4 })).toBe(4); expect(dayOf(EMPTY_FOOD, D).log).toEqual([]) })
})
