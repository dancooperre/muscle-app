import { beforeEach, describe, expect, it, vi } from 'vitest'
import { setHome } from './homestore'
import { cleanFood, EMPTY_FOOD, type ShopItem } from './food'
import { addToCart, afterSending, against, bestOf, cartOf, cleanKroger, codeOf, findProducts, forgetKroger, keepPick, lineCost, seeProducts, walk, wordFor, krogerKey, krogerOn, lineFor, packOf, packsFor, setKrogerTest, signInUrl, takeCode, takeKey, tickOff, type Product } from './kroger'

const box = new Map<string, string>()
beforeEach(() => { box.clear(); vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) }) })
const upc = (n: number) => String(n).padStart(13, '0')
const p = (n: number, name: string, more: Partial<Product> = {}): Product => ({ upc: upc(n), name, price: 2, ...more })
const item = (name: string, amount?: number, unit?: ShopItem['unit']): ShopItem => ({ id: name, name, ...(amount ? { amount, unit } : {}) })
const NOW = Date.UTC(2026, 11, 31)

describe('signing in to Kroger', () => {
  it('is off until someone switches the test on', () => { expect(krogerOn()).toBe(false); setKrogerTest(true); expect(krogerOn()).toBe(true); setKrogerTest(false); expect(krogerOn()).toBe(false) })
  it('only takes a key it asked for, once, within the hour', () => {
    const state = new URL(signInUrl(NOW)).searchParams.get('state')!
    expect(state).toMatch(/^[A-Za-z0-9_-]{32}$/)
    expect(takeKey('someone-elses-word', 'k', NOW)).toBe('other')
    expect(takeKey(state, 'k', NOW + 2 * 3_600_000)).toBe('other')
    expect(krogerKey()).toBeUndefined()
    expect(takeKey(state, 'k', NOW + 1000)).toBe('in')
    expect(krogerKey()).toBe('k')
    expect(takeKey(state, 'other', NOW + 2000)).toBe('other')
    forgetKroger(); expect(box.size).toBe(0)
  })
  it('takes a code copied from the browser, never one of someone else', () => {
    const state = new URL(signInUrl(NOW)).searchParams.get('state')!
    expect(takeCode(codeOf('x'.repeat(32), 'theirs'), NOW)).toBe(false)
    expect(takeCode(` ${codeOf(state, 'mine')}\n`, NOW)).toBe(true)
    expect(krogerKey()).toBe('mine')
  })
})

describe('finding products', () => {
  it('sends only words, the store and the way to get it, 20 at a time', async () => {
    const sent: any[] = [], get = (async (_: string, o: RequestInit) => { const b = JSON.parse(o.body as string); sent.push(b); return sent.length === 2 ? new Response(null, { status: 502 }) : Response.json({ found: b.words.map(() => []) }) }) as unknown as typeof fetch
    const out = await findProducts(Array.from({ length: 25 }, (_, i) => `food ${i}`), '01400943', 'PICKUP', get)
    expect(sent.map((x) => [Object.keys(x).sort(), x.words.length])).toEqual([[['mode', 'store', 'words'], 20], [['mode', 'store', 'words'], 5]])
    expect(out.filter((x) => x === null)).toHaveLength(5)
  })
  it('picks what fits the words, what they took before, and never an allergen for anyone in the family', () => {
    const milk = [p(1, 'Milk Chocolate Bar'), p(2, 'Kroger 2% Reduced Fat Milk'), p(3, 'Silk Unsweet Soy Milk')]
    expect(bestOf('Soy milk', milk, [{}])?.upc).toBe(upc(3))
    expect(bestOf('Milk', milk, [{}], upc(2))?.upc).toBe(upc(2))
    expect(bestOf('Milk', [milk[1]], [{}, { allergies: ['milk'] }])).toBeUndefined()
    expect(against(milk[1], [{ allergies: ['milk'] }]).length).toBeGreaterThan(0)
    expect(bestOf('Chicken breast', [p(4, 'Simple Truth Chicken Breast')], [{ eats: 'vegan' }])).toBeUndefined()
    expect(bestOf('Chicken breast', [p(8, 'Oscar Mayer Deli Fresh Rotisserie Seasoned Chicken Breast'), p(9, 'Heritage Farm Boneless Skinless Chicken Breasts')], [{}])?.upc).toBe(upc(9))
    expect(bestOf('Deli turkey', [p(10, 'Turkey Breast'), p(11, 'Deli Sliced Turkey')], [{}])?.upc).toBe(upc(11))
    expect(bestOf('Quinoa', [p(5, 'Paper Towels')], [{}])).toBeUndefined()
    expect(bestOf('Large eggs', [p(6, 'Large Eggs', { out: true }), p(7, 'Kroger Large Eggs')], [{}])?.upc).toBe(upc(7))
  })
  it('works out how many packs cover the amount', () => {
    expect(packOf('16 oz').g).toBeCloseTo(453.6, 0)
    expect(packOf('1 gal').ml).toBeCloseTo(3785, 0)
    expect(packOf('4 ct / 6 oz').g).toBeCloseTo(680, 0)
    expect(packOf('64 fl oz')).toEqual({ ml: 64 * 29.5735 })
    expect(packsFor(item('Large eggs', 14, 'piece'), '12 ct')).toBe(2)
    expect(packsFor(item('Large eggs', 6, 'piece'), '12 ct')).toBe(1)
    expect(packsFor(item('Ground beef', 900, 'g'), '1 lb')).toBe(2)
    expect(packsFor(item('Ground beef', 460, 'g'), '1 lb')).toBe(1)
    expect(packsFor(item('Avocado', 3, 'piece'), '1 each')).toBe(3)
    expect(packsFor(item('Candles'), '8 ct')).toBe(1)
    expect(packsFor(item('Rice', 50, 'g'), undefined)).toBe(1)
    expect(packsFor(item('Rice', 99999, 'g'), '1 oz')).toBe(12)
  })
})

describe('the cart', () => {
  const lines = [item('Milk'), item('Eggs')].map((x, i) => lineFor(x, [p(i + 1, `Kroger ${x.name}`)], [{}], undefined, undefined, NOW))
  it('joins the same product, and leaves out what is off', () => {
    expect(cartOf(lines)).toEqual([{ upc: upc(1), n: 1 }, { upc: upc(2), n: 1 }])
    expect(cartOf([{ ...lines[0], n: 2 }, { ...lines[0], id: 'x' }, { ...lines[1], on: false }])).toEqual([{ upc: upc(1), n: 3 }])
  })
  it('does not add the same thing again by itself for 3 days', () => {
    const f = afterSending(EMPTY_FOOD, lines, NOW), again = (at: number) => lineFor(item('Milk'), [p(1, 'Kroger Milk')], [{}], f.kroger, undefined, at)
    expect([again(NOW + 864e5).on, again(NOW + 864e5).again]).toEqual([false, true])
    expect([again(NOW + 4 * 864e5).on, again(NOW + 4 * 864e5).upc]).toEqual([true, upc(1)])
    expect(cleanKroger(JSON.parse(JSON.stringify(f.kroger)))).toEqual(f.kroger)
    expect(cleanKroger({ store: { id: '../x', name: 'a' }, mode: 'SHIP', picks: { a: 'b' }, sent: 3 })).toBeUndefined()
  })
  it('ticks off only what went', () => { expect(tickOff({ ...EMPTY_FOOD, shopping: [item('Milk'), item('Eggs')] }, ['Milk']).shopping.map((x) => !!x.done)).toEqual([true, false]) })
  it('knows added, sign in again, busy and nobody knows apart', async () => {
    const add = async (res: () => Response) => { box.set('muscle-kroger', 'old'); return [await addToCart([{ upc: upc(1), n: 1 }], 'PICKUP', (async () => res()) as unknown as typeof fetch), krogerKey()] }
    expect(await add(() => Response.json({ out: 'yes', key: 'new' }))).toEqual(['yes', 'new'])
    expect(await add(() => new Response(null, { status: 401 }))).toEqual(['signin', undefined])
    expect(await add(() => new Response(null, { status: 502 }))).toEqual(['busy', 'old'])
    expect(await add(() => { throw new TypeError('gone') })).toEqual(['unsure', 'old'])
  })
})

describe('prices that show by themselves', () => {
  const shelf = (asked: string[][], fail = false) => vi.fn(async (_u: string, o: RequestInit) => { const w = JSON.parse(String(o.body)).words as string[]; asked.push(w); return fail ? new Response(null, { status: 502 }) : Response.json({ found: w.map((x) => [p(1, x)]) }) }) as unknown as typeof fetch
  it('asks once for each word and store, and again after 6 hours', async () => {
    const asked: string[][] = [], get = shelf(asked)
    expect((await seeProducts(['milk', 'oats', 'milk'], '01400943', 'PICKUP', get, NOW)).map((x) => x?.[0].name)).toEqual(['milk', 'oats', 'milk'])
    await seeProducts(['oats', 'eggs'], '01400943', 'PICKUP', get, NOW + 1000)
    expect(asked).toEqual([['milk', 'oats'], ['eggs']])
    await seeProducts(['milk'], '01400943', 'DELIVERY', get, NOW + 1000); await seeProducts(['milk'], '01400943', 'PICKUP', get, NOW + 7 * 3_600_000)
    expect(asked.length).toBe(4)
    forgetKroger(); expect(box.size).toBe(0)
  })
  it('never keeps a failed answer', async () => {
    const asked: string[][] = []
    expect(await seeProducts(['milk'], '01400943', 'PICKUP', shelf(asked, true), NOW)).toEqual([null])
    expect((await seeProducts(['milk'], '01400943', 'PICKUP', shelf(asked), NOW))[0]).toHaveLength(1)
  })
  it('counts whole packs, and finds their own pick again with its own words', () => {
    const l = lineFor(item('Large eggs', 14, 'piece'), [p(1, 'Large Eggs', { size: '12 ct', price: 3, promo: 2.5 })], [{ allergies: [] }], undefined)
    expect(lineCost(l)).toBe(5)
    const f = keepPick(EMPTY_FOOD, 'Eggs', upc(9), 'Happy Hen Eggs, 12 ct')
    expect(wordFor(f.kroger, 'eggs')).toBe('happy hen eggs'); expect(wordFor(f.kroger, 'Milk (whole)')).toBe('milk')
    expect(cleanKroger({ ...f.kroger, quiet: true })).toEqual({ ...f.kroger, quiet: true })
  })
})

describe('the home store and the aisles', () => {
  it('walks past signs, then the aisles in order, then cold food, then what has no place', () => {
    const l = (id: string, aisle?: Product['aisle']) => lineFor({ id, name: id }, [p(1, id, aisle ? { aisle } : {})], [{ allergies: [] }], undefined)
    const w = walk([l('soap'), l('milk', { name: 'Dairy' }), l('rice', { name: 'Aisle 12', n: 12, bay: 9 }), l('oats', { name: 'Aisle 3', n: 3 }), l('pasta', { name: 'Aisle 12', n: 12, bay: 2 }), l('apples', { name: 'Produce' })])
    expect(w.map((g) => [g.name, ...g.lines.map((x) => x.name)])).toEqual([['Produce', 'apples'], ['Aisle 3', 'oats'], ['Aisle 12', 'pasta', 'rice'], ['Dairy', 'milk'], ['', 'soap']])
  })
  it('keeps the prices they typed with the store they typed them for', () => {
    const price = (usd: number) => ({ milk: { usd, n: 1, unit: 'gallon' as const } }), a = setHome({ ...EMPTY_FOOD, prices: price(3) }, 'walmart')
    expect(a.prices).toEqual(price(3))
    const b = setHome(a, 'heb'); expect(b.prices).toBeUndefined()
    const c = setHome({ ...b, prices: price(4) }, 'walmart'); expect(c.prices).toEqual(price(3)); expect(c.pricesBy).toEqual({ heb: price(4) })
    expect(cleanFood(JSON.parse(JSON.stringify(c)))).toMatchObject({ store: 'walmart', prices: price(3), pricesBy: { heb: price(4) } })
  })
})
