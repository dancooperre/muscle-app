import { beforeEach, describe, expect, it } from 'vitest'
import { route } from './src/index'
import { aisleOf, forgetKey, lock, product, term, unlock } from './src/kroger'

const ORIGIN = 'https://app.example', NOW = Date.now(), STATE = 'abcdefghijklmnopqrstuvwx', UPC = '0001111041700'
const base = { REMINDERS: { idFromName: () => 0, get: () => ({ fetch: async () => new Response('phones') }) }, ALLOW_ORIGIN: ORIGIN, VAPID_SUBJECT: '', APP_URL: `${ORIGIN}/app/` }
const setup = { ...base, KROGER_CLIENT_ID: 'our-id', KROGER_CLIENT_SECRET: 'our-secret' }
type Call = { url: string; o: RequestInit }
const fake = (f: (c: Call, n: number) => Response) => { const calls: Call[] = []; return { calls, get: (async (url: string, o: RequestInit) => { calls.push({ url, o }); return f({ url, o }, calls.length) }) as unknown as typeof fetch } }
const post = (path: string, body: unknown, get: typeof fetch, origin = ORIGIN) => route(new Request(`https://s.example/kroger${path}`, { method: 'POST', headers: { Origin: origin }, body: JSON.stringify(body) }), setup, get)
const open = (path: string, get: typeof fetch) => route(new Request(`https://s.example/kroger${path}`), setup, get)
const token = (a: string, r?: string) => Response.json({ access_token: a, refresh_token: r, expires_in: 1800 })
beforeEach(forgetKey)

describe('Kroger', () => {
  it('is not there without our keys, and only answers our app', async () => {
    const { calls, get } = fake(() => token('x'))
    expect((await route(new Request(`https://s.example/kroger/start?state=${STATE}`), base, get)).status).toBe(404)
    expect((await post('/stores', { zip: '45202' }, get, 'https://evil.example')).status).toBe(403)
    expect(calls).toHaveLength(0)
  })
  it('signs in with one permission, and hands the key over locked, behind the #', async () => {
    const to = new URL((await open(`/start?state=${STATE}`, fetch)).headers.get('Location')!)
    expect([to.origin + to.pathname, to.searchParams.get('scope'), to.searchParams.get('redirect_uri'), to.searchParams.get('state')]).toEqual(['https://api.kroger.com/v1/connect/oauth2/authorize', 'cart.basic:write', 'https://s.example/kroger/back', STATE])
    expect(to.href).not.toContain('our-secret')
    const { calls, get } = fake(() => token('ACCESS', 'REFRESH')), back = (await open(`/back?state=${STATE}&code=abc`, get)).headers.get('Location')!
    expect(new URLSearchParams(calls[0].o.body as string).get('grant_type')).toBe('authorization_code')
    expect(back.startsWith(`${ORIGIN}/app/#/kroger?state=${STATE}&key=`)).toBe(true)
    expect(back).not.toMatch(/ACCESS|REFRESH/)
    const key = new URLSearchParams(back.split('?')[1]).get('key')
    expect(await unlock(key, 'our-secret')).toMatchObject({ a: 'ACCESS', r: 'REFRESH' })
    expect(await unlock(key, 'another')).toBeUndefined()
  })
  it('comes back kindly when they say no, and refuses odd requests', async () => {
    const { calls, get } = fake(() => new Response(null, { status: 400 }))
    expect((await open(`/back?state=${STATE}&error=access_denied`, get)).headers.get('Location')).toBe(`${ORIGIN}/app/#/kroger?state=${STATE}&no=denied`)
    expect(calls).toHaveLength(0)
    expect((await open(`/back?state=${STATE}&code=bad`, get)).headers.get('Location')).toContain('no=failed')
    expect((await open('/start?state=x', get)).status).toBe(400)
    expect((await post('/stores', { zip: '1; DROP' }, get)).status).toBe(400)
    expect((await post('/find', { store: '../../x', words: ['milk'] }, get)).status).toBe(400)
    expect((await post('/find', { store: '01400943', words: Array(21).fill('milk') }, get)).status).toBe(400)
  })
  it('finds products with one key for all searches, and one that fails does not stop the rest', async () => {
    const raw = { upc: UPC, description: 'Kroger 2% Milk', brand: 'Kroger', categories: ['Dairy'], images: [{ perspective: 'front', sizes: [{ size: 'medium', url: 'https://www.kroger.com/product/images/medium/front/0001111041700' }] }], items: [{ size: '1 gal', price: { regular: 1.99, promo: 1.59 } }] }
    const { calls, get } = fake(({ url }) => (url.includes('/token') ? token('APP') : url.includes('eggs') ? new Response(null, { status: 500 }) : Response.json({ data: [raw, { ...raw, upc: '0001111041701', categories: ['Adult Beverage'] }] })))
    const res = await (await post('/find', { store: '01400943', words: ['milk', 'eggs', 'a'], mode: 'DELIVERY', name: 'Sam' }, get)).json() as any
    expect(res.found).toEqual([[{ upc: UPC, name: 'Kroger 2% Milk', brand: 'Kroger', size: '1 gal', price: 1.99, promo: 1.59, img: raw.images[0].sizes[0].url }], null, []])
    expect(calls.filter((c) => c.url.includes('/token'))).toHaveLength(1)
    expect(calls.map((c) => c.url + String(c.o.body)).join()).not.toContain('Sam')
    expect(calls[1].url).toContain('filter.fulfillment=dth')
    expect(product({ upc: 'x' })).toBeUndefined()
    expect([term('2% milk (1 gal)'), term('ab'), term('a b c d e f g h i j')]).toEqual(['2% milk 1 gal', undefined, 'a b c d e f g h'])
  })
  it('shows real stores with a short name, and no warehouse or pharmacy', async () => {
    const at = (locationId: string, name: string) => ({ locationId, name, address: { city: 'Cincinnati' } })
    const { get } = fake(({ url }) => (url.includes('/token') ? token('APP') : Response.json({ data: [at('01400513', 'Kroger - Kroger On the Rhine'), at('542FC807', 'Harris Teeter - - Unused Spoke'), at('02600001', 'Kroger Pharmacy - Clinics'), at('70300001', 'Ralphs - Third Street'), at('53100001', 'Marianos - Marianos West Loop')] })))
    expect((await (await post('/stores', { zip: '45202' }, get)).json() as any).stores.map((x: any) => x.name)).toEqual(['Kroger On the Rhine', 'Ralphs Third Street', 'Marianos West Loop'])
  })
  it('asks once more when Kroger drops a search', async () => {
    let n = 0
    const { get } = fake(({ url }) => (url.includes('/token') ? token('APP') : n++ ? Response.json({ data: [] }) : new Response(null, { status: 500 })))
    expect(await (await post('/find', { store: '01400943', words: ['tuna'] }, get)).json()).toEqual({ found: [[]] })
  })
  const items = [{ upc: UPC, n: 2 }], key = (e: number, r = 'R1') => lock({ a: 'A1', r, e }, 'our-secret')
  it('adds to the cart, and to nothing else', async () => {
    const { calls, get } = fake(() => new Response(null, { status: 204 }))
    expect(await (await post('/add', { key: await key(NOW + 9e5), items, mode: 'PICKUP' }, get)).json()).toEqual({ out: 'yes' })
    expect([calls.length, calls[0].o.method, calls[0].url, JSON.parse(calls[0].o.body as string)]).toEqual([1, 'PUT', 'https://api.kroger.com/v1/cart/add', { items: [{ upc: UPC, quantity: 2, modality: 'PICKUP' }] }])
    expect((await post('/add', { key: 'x'.repeat(80), items }, get)).status).toBe(401)
    expect((await post('/add', { key: await key(NOW + 9e5), items: [{ upc: UPC, n: 1.5 }] }, get)).status).toBe(400)
  })
  it('gets a new key when the old one ended, and hands it on', async () => {
    const { calls, get } = fake(({ url }) => (url.includes('/token') ? token('A2', 'R2') : new Response(null, { status: 204 })))
    const out = await (await post('/add', { key: await key(NOW - 1), items }, get)).json() as any
    expect(await unlock(out.key, 'our-secret')).toMatchObject({ a: 'A2', r: 'R2' })
    expect(new Headers(calls[1].o.headers).get('Authorization')).toBe('Bearer A2')
    expect((await post('/add', { key: await key(NOW - 1), items }, fake(() => new Response(null, { status: 400 })).get)).status).toBe(401)
  })
  it('never sends the cart a second time when the answer got lost', async () => {
    const lost = fake(() => { throw new Error('timeout') })
    expect(await (await post('/add', { key: await key(NOW + 9e5), items }, lost.get)).json()).toEqual({ out: 'unsure' })
    expect(lost.calls).toHaveLength(1)
    const five = fake(() => new Response(null, { status: 503 }))
    expect(await (await post('/add', { key: await key(NOW + 9e5), items }, five.get)).json()).toEqual({ out: 'unsure' })
    expect(five.calls).toHaveLength(1)
  })
})
describe('the aisle of a product', () => {
  it('reads a number only from a numbered aisle', () => {
    expect(aisleOf([{ bayNumber: '13', description: 'AISLE 35', number: '35', side: 'L' }])).toEqual({ name: 'Aisle 35', n: 35, side: 'L', bay: 13 })
    expect(aisleOf([{ description: 'PRODUCE', number: '352' }])).toEqual({ name: 'Produce' })
    expect(aisleOf([{ number: '7' }])).toEqual({ name: 'Aisle 7', n: 7 }); expect(aisleOf([])).toBeUndefined(); expect(aisleOf(undefined)).toBeUndefined()
  })
})
