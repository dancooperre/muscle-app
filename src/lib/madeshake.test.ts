import { describe, expect, it } from 'vitest'
import type { Food } from '../data/foods'
import { codeInLink, fromOff } from './barcode'
import { productCode } from './codephoto'
import { addEntry, cleanFood, eaten, EMPTY_FOOD, hadPowder, removeEntry } from './food'
import { asShake, drinkMade, isTub, madeBefore, madeStop, overCap } from './madeshake'
import { pastFoods } from './past'
import { scoopsIn } from './powder'
import type { Profile } from './types'

const D = '2026-12-25', P = { age: 30, goal: 'lean', allergies: [], dislikes: '', dairyFree: false } as unknown as Profile
const off = (name: string, kcal: number, protein: number, more: object = {}): Food => fromOff('0123456789012', { product: { product_name: name, nutriments: { 'energy-kcal_100g': kcal, proteins_100g: protein, carbohydrates_100g: 10, fat_100g: 2 }, ...more } }, 1)!
// made-up products
const light = off('Vanilla nutrition shake', 93, 3.8, { serving_size: '1 bottle (237 ml)', serving_quantity: 237 })
const strong = off('Chocolate protein shake', 57, 10, { categories_tags: ['en:dairy-drinks', 'en:dairies'], product_quantity: 414 })

describe('a shake from the store', () => {
  it('is one bottle of a drink, whatever the product list calls it', () => {
    expect(asShake(light)).toMatchObject({ cat: 'drink', grams: 237, portion: '1 bottle' })
    expect(asShake(strong)).toMatchObject({ cat: 'dairy', milky: true, grams: 414, portion: '1 bottle' })
    expect(asShake(off('Shake', 60, 5))).toMatchObject({ portion: '1 glass', grams: 250 }) // no size known
    expect(asShake(off('Shake', 60, 5, { serving_quantity: 330, product_quantity: 330 })).portion).toBe('1 bottle')
    expect(asShake(off('Shake', 60, 5, { serving_quantity: 330, product_quantity: 1320 }))).toMatchObject({ portion: '1 serving', grams: 330 }) // a pack of 4
  })
  it("is today's shake, counts in the day, and can be taken off", () => {
    const f = drinkMade(EMPTY_FOOD, D, light, 237, P, 5), x = f.days[D].log[0]
    expect(x).toMatchObject({ kind: 'shake', name: 'Vanilla nutrition shake', kcal: 220, protein: 9, grams: 237, food: light.id })
    expect(x.powder).toBeUndefined(); expect(eaten(f.days[D]).kcal).toBe(220)
    expect(cleanFood(JSON.parse(JSON.stringify(f))).days).toEqual(JSON.parse(JSON.stringify(f.days)))
    expect(eaten(removeEntry(f, D, x.id).days[D]).kcal).toBe(0)
  })
  it('is one tap the next time, the last one first, and only with the shakes', () => {
    const b = { ...strong, id: 'b2', code: '2' }
    const f = drinkMade(drinkMade(EMPTY_FOOD, '2026-12-23', light, 474, P, 5), '2026-12-24', b, 414, P, 9)
    expect(madeBefore(f, P).map((x) => x.id)).toEqual(['b2', light.id]); expect(f.usual[light.id]).toBe(474)
    expect(pastFoods(f, P)).toEqual([])
    expect(madeBefore(f, { ...P, allergies: ['milk'] } as Profile).map((x) => x.id)).not.toContain('b2')
    // our own shakes and other drinks are not in it
    expect(madeBefore(addEntry(EMPTY_FOOD, D, { name: 'Starter', kind: 'shake', kcal: 500, protein: 39 }), P)).toEqual([])
  })
  it('keeps no numbers under 18, and follows the limits for protein powder', () => {
    expect(scoopsIn(light, 237)).toBe(0); expect(scoopsIn(strong, 414)).toBe(2)
    const teen = { ...P, age: 15 }, kid = { ...P, age: 13 }, f = drinkMade(EMPTY_FOOD, D, strong, 414, teen)
    expect(f.days[D].log[0]).toMatchObject({ kind: 'shake', kcal: 0, protein: 0, piece: { kcal: 0, protein: 0 } }); expect(hadPowder(f, D)).toBe(2)
    expect(madeStop(strong, 414, teen)).toBeUndefined(); expect(overCap(EMPTY_FOOD, D, strong, 414, teen)).toBeUndefined()
    expect(overCap(f, D, strong, 414, teen)).toContain('Two scoops a day'); expect(overCap(f, D, light, 237, teen)).toBeUndefined()
    expect(madeStop(strong, 414, kid)).toContain('ask a parent first'); expect(madeStop(strong, 414, { ...kid, teenPowder: true })).toBeUndefined(); expect(madeStop(light, 237, kid)).toBeUndefined()
    expect(madeStop(off('Coffee protein shake', 57, 10), 330, teen)).toContain('caffeine'); expect(madeStop(off('Coffee protein shake', 57, 10), 330, P)).toBeUndefined()
    expect(overCap(f, D, strong, 414, P)).toBeUndefined()
  })
  it('sends a tub of powder to the shake builder', () => {
    for (const n of ['Nutrition powder, vanilla', 'Whey protein isolate', 'Mass gainer']) expect(isTub({ name: n }), n).toBe(true)
    for (const n of ['Whey protein shake', 'Chocolate protein shake', 'Nutrition shake', 'High protein milk']) expect(isTub({ name: n }), n).toBe(false)
  })
})
describe('a QR code on a pack', () => {
  it('counts when it has a product number in it', () => {
    expect(codeInLink('https://example.com/01/03017620422003')).toBe('3017620422003')
    expect(codeInLink('https://example.com/shop/01/00012345678905/10/ABC?17=270101')).toBe('012345678905')
    for (const t of ['https://example.com/shake', 'https://example.com/01/03017620422004', 'https://example.com/?x=/01/03017620422003', 'javascript:/01/03017620422003', '3017620422003']) expect(codeInLink(t), t).toBeUndefined()
    expect(productCode([{ format: 'qr_code', text: 'https://example.com' }, { format: 'qr_code', text: 'https://example.com/01/03017620422003' }])).toBe('3017620422003')
  })
})
