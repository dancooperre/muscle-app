import { describe, expect, it } from 'vitest'
import { FOODS } from '../data/foods'
import { INGREDIENTS, INGREDIENT_LIST } from '../data/shakes'
import { cleanFood } from './food'
import { MEASURES, allMeasures, measuresFor, perMeasure, readNumber, recipeMeasures, showNumber, usualMeasure } from './measure'
import { cleanIngredient, fromFood } from './ownfood'
import { cleanAmounts, setExact, totals } from './shakes'

const X = INGREDIENTS
describe('typing an amount', () => {
  it('reads fractions, decimals and commas', () => {
    for (const [t, n] of [['1/2', 0.5], ['1 1/2', 1.5], ['½', 0.5], ['1½', 1.5], ['2', 2], ['0,5', 0.5], ['.25', 0.25], [' 3 ', 3], ['⅓', 1 / 3]] as const) expect(readNumber(t), t).toBeCloseTo(n, 5)
    for (const t of ['', 'abc', '1/0', '1/', '1//2', '-1', '1 2']) expect(readNumber(t), t).toBeUndefined()
  })
  it('shows what they typed back as a kitchen fraction', () => {
    expect(showNumber(0.5, 'cup')).toBe('½'); expect(showNumber(1.333, 'cup')).toBe('1⅓'); expect(showNumber(2, 'tbsp')).toBe('2'); expect(showNumber(1.1, 'cup')).toBe('1.1'); expect(showNumber(37.4, 'g')).toBe('37')
  })
  it('keeps the exact amount, not the nearest slider step, also after a restart', () => {
    const a = setExact({ oats: 40 }, 'oats', 52, {})
    expect(a.oats).toBe(52)
    expect(cleanAmounts(setExact({}, 'honey', 8, {}))).toEqual({ honey: 8 })
    expect(setExact({}, 'whey', 9, {}).whey).toBe(4)
    expect(setExact({}, 'whey', 3, { age: 16, teenPowder: true }).whey).toBe(1)
    expect(setExact({}, 'creatine', 20, {}).creatine).toBe(5)
  })
})
describe('every measure', () => {
  it('goes there and back for everything in the list', () => {
    for (const x of INGREDIENT_LIST) {
      const l = measuresFor(x)
      expect(l, x.id).toContain(x.unit)
      expect(l, x.id).toContain(usualMeasure(x, 'imperial'))
      for (const m of l) expect(perMeasure(x, m)!, `${x.id} ${m}`).toBeGreaterThan(0)
      if (x.id !== 'creatine') expect(l.length, x.id).toBeGreaterThan(2)
    }
    expect(Object.fromEntries(MEASURES.map((m) => [m, m]))).toHaveProperty('cup')
  })
  it('knows the weights on the USDA list', () => {
    expect(perMeasure(X['whole-milk'], 'cup')).toBeCloseTo(236.6, 1)
    expect(perMeasure(X.oats, 'cup')).toBeCloseTo(104, 1)
    expect(perMeasure(X.honey, 'tsp')).toBeCloseTo(1 / 3, 3)
    expect(perMeasure(X['peanut-butter'], 'g')).toBeCloseTo(1 / 16, 4)
    expect(perMeasure(X.banana, 'g')).toBeCloseTo(1 / 118, 5)
    expect(totals({ honey: perMeasure(X.honey, 'tsp')! * 3 }).kcal).toBeCloseTo(64, 1)
  })
  it('says one amount in all of them', () => {
    expect(allMeasures(X['whole-milk'], 250)).toEqual(['1 cup', '8.5 fl oz', '250 ml', '258 g', '9.1 oz'])
    expect(allMeasures(X['peanut-butter'], 2)).toEqual(['⅛ cup', '2 tbsp', '6 tsp', '32 g', '1.1 oz'])
    expect(allMeasures(X.whey, 2)).toEqual(['60 g', '2.1 oz', '2 scoops'])
    expect(allMeasures(X.banana, 0.5)).toContain('59 g')
  })
  it('does the same for recipe lines', () => {
    expect(recipeMeasures('2% milk', 1, 'cup', 244)).toEqual(expect.arrayContaining(['8 fl oz', '237 ml', '244 g']))
    expect(recipeMeasures('honey', 1, 'tbsp', 21)).toEqual(expect.arrayContaining(['3 tsp', '21 g']))
    expect(recipeMeasures('salt', 1, 'pinch', 0.4)).toEqual([])
    expect(recipeMeasures('dry milk powder', 0.25, 'cup', 30).join()).not.toContain('fl oz')
  })
  it('never guesses the weight of a cup for their own food, and keeps it when known', () => {
    const chia = fromFood(FOODS.find((f) => /^Chia/.test(f.name))!), apple = fromFood(FOODS.find((f) => f.name === 'Apple')!)
    expect(measuresFor(chia)).toContain('tbsp')
    expect(measuresFor(apple)).toContain('piece')
    expect(perMeasure(cleanIngredient(JSON.parse(JSON.stringify(apple)))!, 'piece')).toBe(182)
    expect(measuresFor({ unit: 'g' })).toEqual(['g', 'oz'])
  })
  it('remembers how they measure, and drops odd values', () => {
    expect(cleanFood({ measures: { oats: 'cup', honey: 'bucket' } }).measures).toEqual({ oats: 'cup' })
  })
  it('counts greens', () => { expect(totals({ spinach: 60 })).toMatchObject({ kcal: 13.8 }); expect(totals({ spinach: 60 }).fruit).toBeGreaterThan(0.5) })
})
