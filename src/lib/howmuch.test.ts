import { describe, expect, it } from 'vitest'
import { FOODS, type Food } from '../data/foods'
import { fromOff, servingWords } from './barcode'
import { allWays, firstWay, inWay, sameAs, waysFor, weighs, withAmount } from './howmuch'
import { perMeasure } from './measure'
import { scanToShake } from './scanadd'

const food = (n: string): Food => FOODS.find((f) => f.name === n)!
const pack = (name: string, x: Partial<Food> = {}): Food => ({ id: 'b1', code: '1', name, cat: 'meal', portion: '1 serving', grams: 32, per: { kcal: 590, protein: 22, carbs: 22, fat: 50 }, ...x })

describe('how much of a food', () => {
  it('gives milk in cups, fluid ounces, spoons, ounces, grams and milliliters', () => {
    expect(waysFor(weighs(food('Whole milk')))).toEqual(['cup', 'floz', 'tbsp', 'tsp', 'g', 'oz', 'ml'])
    expect(allWays(food('Whole milk'), 244)).toEqual(expect.arrayContaining(['1 cup', '8 fl oz', '244 g', '8.6 oz', '237 ml']))
    expect(inWay(food('Whole milk'), 366, 'cup')).toBe('1½ cups')
  })
  it('counts pieces by what they are called', () => {
    expect(allWays(food('Banana'), 236)[0]).toBe('2 medium')
    expect(firstWay(food('Banana'), 'imperial')).toBe('piece')
  })
  it('every food has pieces, spoons or a weight, and the usual portion comes back as it was', () => {
    for (const f of FOODS) {
      const w = weighs(f), m = firstWay(f, 'imperial')
      expect(waysFor(w), f.name).toContain(m)
      for (const y of waysFor(w)) expect(perMeasure(w, y), `${f.name} ${y}`).toBeGreaterThan(0)
      if (w.dens) { expect(w.dens, f.name).toBeGreaterThan(0.03); expect(w.dens, f.name).toBeLessThan(1.6) }
      expect(allWays(f, f.grams).length, f.name).toBeGreaterThan(1)
      expect(allWays(f, f.grams).join(), f.name).not.toMatch(/undefined|NaN/)
    }
  })
  it('never guesses what a cup weighs', () => {
    const w = weighs(pack('Frozen lasagna', { per: { kcal: 150, protein: 8, carbs: 15, fat: 6 }, grams: 250 }))
    expect(w.dens).toBeUndefined()
    expect(waysFor(w)).toEqual(['piece', 'g', 'oz'])
    expect(allWays(pack('Frozen lasagna', { grams: 250 }), 500)[0]).toBe('2 servings')
  })
  it('knows a scanned peanut butter by its spoon, but not peanut butter cups', () => {
    expect(sameAs(pack('Crunchy Peanut Butter, Good Nut'))).toBe('peanut-butter')
    expect(sameAs(pack('Peanut butter cups', { per: { kcal: 515, protein: 10, carbs: 55, fat: 30 } }))).toBeUndefined()
    expect(allWays(pack('Crunchy Peanut Butter'), 32)).toContain('2 tbsp')
  })
  it('reads the spoon on a label', () => {
    expect([servingWords('2 Tbsp (32 g)'), servingWords('1/2 cup (40g)'), servingWords('3 cookies (34 g)'), servingWords('32 g'), servingWords(undefined)]).toEqual(['2 tbsp', '1/2 cup', '3 cookies', undefined, undefined])
    const f = fromOff('3017620422003', { status: 1, product: { product_name: 'Choco spread', serving_size: '2 tbsp (37 g)', serving_quantity: 37, nutriments: { 'energy-kcal_100g': 540, proteins_100g: 6, carbohydrates_100g: 57, fat_100g: 31 } } })!
    expect(f.portion).toBe('2 tbsp'); expect(allWays(f, 37)).toContain('2 tbsp')
  })
  it('puts the amount in words for people who see no numbers', () => expect(withAmount(food('Whole milk'), 488, undefined, 'imperial')).toBe('Whole milk, 2 cups'))
})

describe('a scanned product in a shake', () => {
  const adult = { age: 30 }, teen = { age: 15 }
  it('takes the place of our own ingredient when it is the same thing', () => expect(scanToShake(pack('Crunchy Peanut Butter'), adult)).toMatchObject({ ours: true, ing: { id: 'peanut-butter' } }))
  it('is added on its own when it is something else', () => {
    const r = scanToShake(pack('Granola with honey', { per: { kcal: 450, protein: 10, carbs: 65, fat: 15 } }), adult)
    expect(r).toMatchObject({ ours: false, ing: { name: 'Granola with honey' } })
  })
  it('leaves out allergies, alcohol and what is not for their age', () => {
    expect(scanToShake(pack('Crunchy Peanut Butter'), { ...adult, allergies: ['peanut'] })).toHaveProperty('no')
    expect(scanToShake(pack('Irish cream liqueur'), adult)).toHaveProperty('no')
    for (const n of ['Whey protein vanilla', 'Creatine monohydrate', 'Mass gainer', 'Energy drink with caffeine']) expect(scanToShake(pack(n, { per: { kcal: 380, protein: 75, carbs: 8, fat: 5 } }), teen), n).toHaveProperty('no')
  })
  it('keeps the one scoop limit for a teen who turned powder on', () => {
    const on = { age: 15, teenPowder: true } as Parameters<typeof scanToShake>[1]
    const whey = scanToShake(pack('Whey protein vanilla', { per: { kcal: 380, protein: 75, carbs: 8, fat: 5 } }), on)
    if ('ing' in whey) expect(whey.ing.id).toBe('whey')
    expect(scanToShake(pack('Mass gainer'), on)).toHaveProperty('no')
  })
})
