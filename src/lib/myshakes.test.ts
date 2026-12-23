import { describe, expect, it } from 'vitest'
import type { Food } from '../data/foods'
import { BASE, INGREDIENTS, registerExact } from '../data/shakes'
import { drinkAgain, shakeToday } from './again'
import { exactFor } from './exact'
import { cleanFood, dayOf, EMPTY_FOOD, type FavShake } from './food'
import { allWays, firstWay, inWay, waysFor, weighs } from './howmuch'
import { foodFrom, readLabel } from './labelread'
import { allMeasures, measuresFor, perMeasure } from './measure'
import { drankShake, nameShake, sameShake, undrank, usualOf } from './myshakes'
import { fromFood } from './ownfood'
import type { Profile } from './types'

const D = '2026-12-23', P = { age: 30, goal: 'lean', allergies: [], dislikes: '', dairyFree: false } as unknown as Profile
const mix = { 'whole-milk': 300, whey: 1, banana: 1 }
describe('a shake with a name', () => {
  it('is saved with everything in it, and the same name is never there twice', () => {
    let f = nameShake(EMPTY_FOOD, 'fav-1', '  Morning   shake ', mix, D)
    expect(f.favs).toEqual([{ id: 'fav-1', name: 'Morning shake', amounts: mix }]); expect(f.shake).toEqual({ from: 'fav-1', amounts: mix, at: D })
    f = nameShake(f, 'fav-2', 'morning shake', { ...mix, whey: 2 }, D)
    expect(f.favs).toHaveLength(1); expect(f.favs[0].id).toBe('fav-1'); expect(f.favs[0].amounts.whey).toBe(2)
    expect(cleanFood(JSON.parse(JSON.stringify(f)))).toEqual(f)
  })
  it('starts with what they usually put in, after the same change 3 times', () => {
    let f = nameShake(EMPTY_FOOD, 'fav-1', 'Mine', mix, D)
    const more = { 'whole-milk': 300, whey: 2, oats: 40 }, now = () => usualOf(f.favs[0])
    f = drankShake(f, 'fav-1', more); f = drankShake(f, 'fav-1', more)
    expect(sameShake(now(), mix)).toBe(true) // twice can be a coincidence
    f = drankShake(f, 'fav-1', more)
    expect(now()).toEqual(more) // more whey, oats added, no banana
    f = drankShake(f, 'fav-1', mix); expect(now()).toEqual(more) // one other day changes nothing
    expect(cleanFood(JSON.parse(JSON.stringify(f))).favs).toEqual(f.favs)
    for (let k = 0; k < 9; k++) f = drankShake(f, 'fav-1', mix)
    expect(f.favs[0].last).toHaveLength(5); expect(now()).toEqual(mix)
    expect(undrank(drankShake(f, 'fav-1', more), 'fav-1').favs[0].last!.every((a) => sameShake(a, mix))).toBe(true)
  })
  it('is one tap on the Eat tab, and keeps to the powder limit under 18', () => {
    const x: FavShake = { id: 'fav-1', name: 'Mine', amounts: { ...mix, whey: 2 } }, f = drinkAgain({ ...EMPTY_FOOD, favs: [x] }, D, x, P)
    expect(dayOf(f, D).log[0]).toMatchObject({ name: 'Mine', kind: 'shake' }); expect(f.favs[0].last).toHaveLength(1)
    expect(shakeToday(x, { ...P, age: 15 }).whey ?? 0).toBe(0)
    const dairyFree = shakeToday(x, { ...P, dairyFree: true }); expect(dairyFree['whole-milk']).toBeUndefined()
  })
})

const LABEL = 'Nutrition Facts\n30 servings per container\nServing size 2 Scoops (62g)\nAmount per serving\nCalories 240\nTotal Fat 3g\nTotal Carbohydrate 6g\nProtein 48g'
describe('amounts in servings', () => {
  const l = readLabel(LABEL), whey: Food = { ...foodFrom(l, 'Vanilla whey'), id: 'b3017620422003', code: '3017620422003', fixed: true }
  it('reads "2 scoops" next to the grams on the label', () => {
    expect(l).toMatchObject({ grams: 62, words: '2 scoops' }); expect(whey.portion).toBe('2 scoops')
    expect(readLabel('Serving size (32g)\nCalories 190').words).toBeUndefined()
  })
  it('asks a food with a label in servings first, and still knows scoops and grams', () => {
    const w = weighs(whey)
    expect(firstWay(whey, 'imperial')).toBe('serving'); expect(waysFor(w)).toEqual(['serving', 'piece', 'g', 'oz'])
    expect(perMeasure(w, 'serving')).toBe(62); expect(inWay(whey, 124, 'serving')).toBe('2 servings'); expect(allWays(whey, 124)).toEqual(expect.arrayContaining(['2 servings', '4 scoops', '124 g']))
  })
  it('counts one serving of their own powder in a shake as the label says', () => {
    const e = exactFor('whey', whey)!
    expect(e).toMatchObject({ each: 31, serve: 62 }); expect(e.kcal).toBeCloseTo(120); expect(e.protein).toBeCloseTo(24)
    registerExact({ whey: e })
    try {
      expect(measuresFor(INGREDIENTS.whey)).toContain('serving'); expect(perMeasure(INGREDIENTS.whey, 'serving')).toBe(2)
      expect(allMeasures(INGREDIENTS.whey, 4)).toContain('2 servings')
    } finally { registerExact({}) }
    expect(measuresFor(BASE.whey)).not.toContain('serving') // unknown until they show us a label
  })
  it('works for their own ingredient, and is never offered without a label', () => {
    const x = fromFood({ ...whey, name: 'Oat bites', portion: '1 serving', grams: 40 })
    expect(x.serve).toBe(40); expect(perMeasure(x, 'serving')).toBe(40)
    expect(weighs({ ...whey, code: undefined, fixed: undefined, id: 'u1-x' }).serve).toBeUndefined()
    expect(weighs({ ...whey, portion: '100 g', grams: 100 }).serve).toBeUndefined()
  })
})
