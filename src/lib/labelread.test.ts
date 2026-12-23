import { afterEach, describe, expect, it } from 'vitest'
import { BASE, INGREDIENTS, registerExact } from '../data/shakes'
import { canReplace, cleanExact, dropExact, exactFor, guessIngredient, setProduct } from './exact'
import { cleanFood, EMPTY_FOOD, saveProduct } from './food'
import { foodFrom, isLabel, namesOn, readLabel, together } from './labelread'
import { backupUrl, findByName, forgetSearches, SEARCHES, searchUrl } from './namesearch'
import { canHave, totals } from './shakes'

const US = 'Nutrition Facts\n14 servings per container\nServing size 2 Tbsp (32g)\nAmount per serving\nCalories 190\nTotal Fat 16g 20%\nSaturated Fat 2.5g 13%\nTrans Fat 0g\nCholesterol 0mg 0%\nSodium 135mg 6%\nTotal Carbohydrate 7g 3%\nDietary Fiber 2g 7%\nTotal Sugars 3g\nIncludes 2g Added Sugars 4%\nProtein 8g\nINGREDIENTS: ROASTED PEANUTS, SUGAR, PALM OIL, SALT. CONTAINS PEANUTS. MAY CONTAIN TREE NUTS.'
const PB = { kcal: 190, fat: 16, sat: 2.5, sodium: 135, carbs: 7, fiber: 2, sugar: 2, protein: 8 }
describe('reading a label from a photo', () => {
  it('reads folded and wide labels, with many nutrients on one line', () => {
    const wide = 'Nutrition Amount/Serving %DV* Amount/Serving %DV* Amount/Serving %DV*\nFacts Total Fat 2g 3% Cholest.0mg 0% Dietary Fiber 3g 11%\nServing Size 1 Bar (40g) Sat. Fat 0.5g 3% Sodium 105mg 5% Sugars 9g\nCalories 150 Trans Fat 0g Total Carb. 28g 10% Protein 5g\nCalories from Fat 20 Vitamin A 5%·Vitamin C 10%'
    expect(readLabel(wide)).toMatchObject({ grams: 40, odd: false, n: { kcal: 150, fat: 2, sat: 0.5, carbs: 28, fiber: 3, sugar: 9, protein: 5, sodium: 105 } })
    const row = 'Carbohydrate Choices: 2\nNutrition Facts Serving size: 1 pouch (45g), Amount per serving: Calories 180, Total Fat 4g (5% DV), Sat. Fat 1g\n(5% DV), Trans Fat 0g, Sodium 90mg (4% DV), Total Carb. 30g (11% DV), Fiber 2g (7% DV), Total Sugars 8g (Incl. 6g Added Sugars, 12% DV), Protein 6g, Iron (2% DV)'
    expect(readLabel(row)).toMatchObject({ grams: 45, odd: false, n: { kcal: 180, fat: 4, sat: 1, carbs: 30, fiber: 2, sugar: 6, protein: 6 } })
    expect(readLabel('Amount per serving 170\nCalories\n% Daily Value*\nTotal Fat 2g 3%\nTotal Carbohydrate 30g 11%\nProtein 9g').n.kcal).toBe(170)
  })
  it('reads a label from the US', () => {
    const l = readLabel(US)
    expect(l).toMatchObject({ grams: 32, per: 'serving', odd: false }); expect(l.n).toEqual(PB)
    expect(l.has).toEqual(expect.arrayContaining(['peanut', 'treenut'])); expect(isLabel(l)).toBe(true)
  })
  it('mends what a phone often misreads: g for 9, O for 0, a number on the next line', () => {
    const l = readLabel('Serving size 1 scoop (329)\nCalories\n120\nTotal Fat 1.59\nSodium 50mg\nTotal Carbohydrate 39\nTotal Sugars lg\nProtein 249')
    expect(l.grams).toBe(32); expect(l.n).toMatchObject({ kcal: 120, fat: 1.5, carbs: 3, sugar: 1, protein: 24 }); expect(l.odd).toBe(false)
    expect(readLabel('Calories 0\nTotal Fat Og\nProtein Og').n).toMatchObject({ kcal: 0, fat: 0, protein: 0 })
  })
  it('reads a label from Europe, for 100 g, also when the points were missed', () => {
    const want = { kcal: 385, fat: 6.5, sat: 1.9, carbs: 8, sugar: 5.2, fiber: 1, protein: 74, sodium: 220 }
    const a = readLabel('Nutrition per 100 g per 30 g\nEnergy 1620 kJ / 385 kcal 486 kJ / 116 kcal\nFat 6.5 g 2.0 g\nof which saturates 1.9 g 0.6 g\nCarbohydrate 8.0 g 2.4 g\nof which sugars 5.2 g 1.6 g\nFibre 1.0 g 0.3 g\nProtein 74 g 22 g\nSalt 0.55 g 0.17 g')
    expect(a).toMatchObject({ grams: 100, per: '100', odd: false }); expect(a.n).toEqual(want)
    const b = readLabel('Nutrition per 100g per30g\nEnergy 1620kJ/385kcal\nFat 65g 20g\nof which saturates 19g 06g\nCabohydrate 80g 24g\nof which sugars 52g 16g\nFibre 10g 03g\nProtein 74g 22g\nSalt 055g 017g')
    expect(b.n).toEqual(want)
  })
  it('reads a g that was seen twice as whole grams on a label from the US', () => {
    expect(readLabel('Calories 190\nTotal Fat 7g\nTotal Carbohydrate 22g\nTotal Sugars 69g\nProtein 10g').n.sugar).toBe(6)
  })
  it('says so when the numbers do not add up, and leaves missing ones empty', () => {
    expect(readLabel('Calories 500\nTotal Fat 2.5g\nTotal Carbohydrate 3.5g\nProtein 4.5g').odd).toBe(true)
    expect(readLabel('Calories 190\nProtein 8g\nSodium 10mg').n).toEqual({ kcal: 190, protein: 8, sodium: 10 })
    expect(isLabel(readLabel('Creamy Peanut Butter'))).toBe(false)
  })
  it('puts more than one reading of a photo together', () => {
    const l = together([readLabel('Calories 190\nProtein 8g'), readLabel('Serving size (32g)\nTotal Fat 16g\nTotal Carbohydrate 7g\nProtein 8g')])
    expect(l).toMatchObject({ grams: 32, odd: false, n: { kcal: 190, fat: 16, carbs: 7, protein: 8 } })
  })
  it('finds the name on the front by the biggest words', () => {
    const w = (text: string, height: number, sure = 90) => ({ text, height, sure })
    expect(namesOn([w('NORTHFIELD', 90), w('Creamy', 55), w('Peanut', 55), w('Butter', 55), w('NET', 18), w('454g', 18), w('~|x', 80), w('blurry', 60, 20)])).toBe('NORTHFIELD Creamy Peanut Butter')
    expect(namesOn([])).toBe('')
  })
})

describe('searching a product by name', () => {
  const ok = (b: unknown, s = 200) => (async () => new Response(JSON.stringify(b), { status: s })) as unknown as typeof fetch
  const p = { code: '0012345678905', product_name: 'Peanut Butter', brands: 'Testbrand', nutriments: { 'energy-kcal_100g': 600, proteins_100g: 25 } }
  it('sends the words and nothing about the person', async () => {
    forgetSearches()
    const calls: [string, RequestInit][] = []
    await findByName('  peanut   butter <x> ', (async (u: string, i: RequestInit) => { calls.push([u, i]); return new Response(JSON.stringify({ products: [p] })) }) as unknown as typeof fetch)
    expect(calls).toHaveLength(1); expect(calls[0][0]).toBe(searchUrl('peanut butter x'))
    expect(calls[0][1].credentials).toBe('omit'); expect(calls[0][1].referrerPolicy).toBe('no-referrer'); expect(calls[0][1].body).toBeUndefined()
  })
  it('reads both kinds of answers, and leaves out products without numbers', async () => {
    forgetSearches()
    const a = await findByName('peanut', ok({ products: [p, { ...p }, { code: '1', product_name: 'No numbers' }] }))
    if (a.ok !== 'found') throw new Error(a.ok)
    expect(a.foods.map((f) => f.name)).toEqual(['Peanut Butter, Testbrand'])
    const b = await findByName('peanut', (async (u: string) => { if (!u.startsWith(backupUrl('').slice(0, 40))) throw new TypeError('down'); return new Response(JSON.stringify({ hits: [{ ...p, brands: ['Testbrand'] }] })) }) as unknown as typeof fetch)
    expect(b.ok).toBe('found')
  })
  it('no internet, too many searches and nothing found all lead somewhere', async () => {
    forgetSearches()
    expect((await findByName('x', ok({ products: [] }))).ok).toBe('none')
    expect((await findByName('oats', ok({ products: [] }))).ok).toBe('none')
    expect((await findByName('oats', (async () => { throw new TypeError() }) as unknown as typeof fetch)).ok).toBe('offline')
    expect((await findByName('oats', ok({}, 429))).ok).toBe('busy')
    for (let k = 0; k < SEARCHES; k++) await findByName('oats', ok({ products: [p] }))
    expect((await findByName('oats', ok({ products: [p] }))).ok).toBe('busy')
  })
})

describe('their own product in every shake', () => {
  afterEach(() => registerExact({}))
  const pb = { ...foodFrom(readLabel(US), 'Northfield Creamy Peanut Butter'), id: 'm1' }
  it('guesses what a product is', () => {
    const g = (name: string, more = {}) => guessIngredient({ ...pb, name, ...more })
    expect(g('Northfield Creamy Peanut Butter')).toBe('peanut-butter'); expect(g('Gold Whey Protein, Chocolate')).toBe('whey'); expect(g('Clover Honey')).toBe('honey')
    expect(g('Vanilla Greek Yogurt')).toBe('greek-yogurt'); expect(g('Whole Milk')).toBe('whole-milk'); expect(g('Rolled Oats')).toBe('oats'); expect(g('Tomato Soup')).toBeUndefined()
    expect(canReplace(pb)[0].id).toBe('peanut-butter')
  })
  it('uses the label for one spoon or one scoop, and goes back to ours', () => {
    const e = exactFor('peanut-butter', pb)!
    expect(e.kcal).toBeCloseTo(95, 0); expect(e.protein).toBeCloseTo(4, 1)
    const whey = { ...pb, id: 'm2', name: 'Whey', grams: 40, per: { kcal: 400, protein: 75, carbs: 10, fat: 6 } }, f = setProduct(EMPTY_FOOD, 'whey', whey)
    expect(f.exact.whey).toMatchObject({ kcal: 160, protein: 30, each: 40 })
    registerExact(f.exact)
    expect(totals({ whey: 2 })).toMatchObject({ kcal: 320, protein: 60 }); expect(INGREDIENTS.whey.product).toBe('Whey')
    registerExact(dropExact(f, 'whey').exact)
    expect(INGREDIENTS.whey).toEqual(BASE.whey)
  })
  it('a corrected label reaches the shakes, and allergens on it count', () => {
    const f = setProduct(saveProduct(EMPTY_FOOD, pb), 'almond-butter', pb)
    const g = saveProduct(f, { ...pb, per: { ...pb.per, protein: 50 } })
    expect(g.exact['almond-butter'].protein).toBeCloseTo(8, 0)
    registerExact(f.exact)
    expect(canHave(INGREDIENTS['almond-butter'], { allergies: ['peanut'] })).toBe(false)
  })
  it('survives a backup, and damaged data is dropped', () => {
    const f = setProduct(saveProduct(EMPTY_FOOD, pb), 'peanut-butter', pb)
    expect(cleanFood(JSON.parse(JSON.stringify(f))).exact).toEqual(f.exact)
    expect(cleanExact({ whey: { name: 'x' }, nope: f.exact['peanut-butter'], honey: 3 })).toEqual({})
  })
})
