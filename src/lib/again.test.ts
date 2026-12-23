import { describe, expect, it } from 'vitest'
import type { Food } from '../data/foods'
import { againFoods, eatFood } from './again'
import { lookup } from './barcode'
import { cleanFood, dayOf, EMPTY_FOOD, saveProduct } from './food'
import type { Profile } from './types'

const P = { age: 30, goal: 'lean', allergies: [], dislikes: '' } as unknown as Profile
const CODE = '3017620422003', D = '2026-12-23'
const bar: Food = { id: `b${CODE}`, code: CODE, fixed: true, name: 'Oat bar', cat: 'snack', portion: '1 serving', grams: 40, per: { kcal: 400, protein: 20, carbs: 50, fat: 12 } }
const milk: Food = { ...bar, id: 'm1', code: undefined, name: 'Kefir drink', has: ['en:milk'] }
const reply = (b: unknown) => (async () => new Response(JSON.stringify(b))) as unknown as typeof fetch

describe('log it once, then again in one tap', () => {
  it('a food from a label is found by its barcode next time, with no internet and after a reload', async () => {
    const f = cleanFood(JSON.parse(JSON.stringify(saveProduct(EMPTY_FOOD, bar))))
    const none = (async () => { throw new Error('no lookup should happen') }) as unknown as typeof fetch
    const r = await lookup(`0${CODE}`.slice(-13), f.products, none, Date.now() + 1e11)
    expect(r.ok === 'found' && r.food.name).toBe('Oat bar')
  })
  it('lists what they logged with the amount they had, the last one first, also after a reload', () => {
    let f = saveProduct(saveProduct(EMPTY_FOOD, bar), milk)
    expect(againFoods(f, P)).toEqual([]) // only looked at
    f = eatFood(f, D, bar, 80, P, 'metric'); f = eatFood(f, D, milk, 200, P, 'metric'); f = eatFood(f, D, bar, 60, P, 'metric')
    f = cleanFood(JSON.parse(JSON.stringify(f)))
    expect(againFoods(f, P).map((x) => x.name)).toEqual(['Oat bar', 'Kefir drink'])
    expect(f.usual[bar.id]).toBe(60); expect(dayOf(f, D).log.map((x) => x.kcal)).toEqual([320, 800, 240])
    expect(againFoods(f, { ...P, allergies: ['milk'] } as Profile).map((x) => x.name)).toEqual(['Oat bar'])
  })
  it('keeps only the words under 18', () => {
    const f = eatFood(saveProduct(EMPTY_FOOD, bar), D, bar, 40, { age: 15 }, 'metric'), e = dayOf(f, D).log[0]
    expect(e.name).toContain('Oat bar'); expect([e.kcal, e.protein]).toEqual([0, 0]); expect(againFoods(f, { ...P, age: 15 })).toHaveLength(1)
  })
  it('a full list drops what was only looked at, never what they eat', () => {
    let f = eatFood(saveProduct(EMPTY_FOOD, bar), D, bar, 40, P, 'metric')
    for (let k = 0; k < 450; k++) f = saveProduct(f, { ...milk, id: `x${k}` })
    expect(f.products).toHaveLength(400); expect(f.products.some((x) => x.id === bar.id)).toBe(true); expect(f.products[0].id).toBe('x449')
  })
  it('a product without numbers still gives its name, so only the picture is left to do', async () => {
    expect(await lookup(CODE, [], reply({ product: { product_name: 'Oat bar', brands: 'Testbrand, Other', nutriments: {} } }))).toEqual({ ok: 'unknown', name: 'Oat bar, Testbrand' })
    expect(await lookup(CODE, [], reply({ status: 0 }))).toEqual({ ok: 'unknown' })
  })
})
