import { b64u, unb64u } from './webpush'

/**
 * Kroger (Dan, December 31, 2026): sign in once, find the shopping list at one store, and put it in the Kroger cart.
 * Kroger only talks to a server that has our secret key, so this stands in between and saves nothing. The person's
 * Kroger key goes to their own phone, locked with our secret: the phone keeps it but can not read it, and it only works
 * through this server. We ask for one permission, adding to the cart. Kroger has nothing that pays or orders.
 */
export interface KrogerSetup { ALLOW_ORIGIN: string; APP_URL?: string; KROGER_CLIENT_ID?: string; KROGER_CLIENT_SECRET?: string; /** Kroger's practice server while testing */ KROGER_API?: string }
type Ready = KrogerSetup & { KROGER_CLIENT_ID: string; KROGER_CLIENT_SECRET: string }
export interface Keys { a: string; r?: string; /** when `a` ends */ e: number }
export interface Product { upc: string; name: string; brand?: string; size?: string; price?: number; /** on sale */ promo?: number; img?: string; out?: true; /** where it stands in this store */ aisle?: Aisle }
/** `n` only for a numbered aisle. Kroger gives no map of the floor, only this. */
export interface Aisle { name: string; n?: number; side?: 'L' | 'R'; bay?: number }
export interface Shop { id: string; name: string; address: string }

const api = (s: Ready) => (s.KROGER_API === 'https://api-ce.kroger.com' ? s.KROGER_API : 'https://api.kroger.com') + '/v1'
const STATE = /^[A-Za-z0-9_-]{20,64}$/
const enc = new TextEncoder()
export const MAX_WORDS = 20, MAX_CART = 50

// ---- the locked key --------------------------------------------------------------------------------------------
/** `what` keeps the keys of each service apart (tracker.ts uses this too). */
const lockKey = async (secret: string, what: string) => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', enc.encode(`muscle-app ${what} ${secret}`)), 'AES-GCM', false, ['encrypt', 'decrypt'])
export async function lock(k: Keys, secret: string, what = 'kroger'): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12)), body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await lockKey(secret, what), enc.encode(JSON.stringify(k))))
  const all = new Uint8Array(12 + body.length)
  all.set(iv); all.set(body, 12)
  return b64u(all)
}
export async function unlock(t: unknown, secret: string, what = 'kroger'): Promise<Keys | undefined> {
  if (typeof t !== 'string' || t.length < 40 || t.length > 12_000) return undefined
  try {
    const all = unb64u(t)
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, await lockKey(secret, what), all.slice(12)))) as Keys
  } catch { return undefined }
}

// ---- Kroger's own answers ------------------------------------------------------------------------------------------
const wait = () => AbortSignal.timeout(15_000)
/** Undefined when Kroger says no. It throws when Kroger does not answer. */
async function token(s: Ready, form: Record<string, string>, get: typeof fetch, now: number): Promise<Keys | undefined> {
  const res = await get(`${api(s)}/connect/oauth2/token`, { method: 'POST', signal: wait(), headers: { Authorization: `Basic ${btoa(`${s.KROGER_CLIENT_ID}:${s.KROGER_CLIENT_SECRET}`)}`, 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: new URLSearchParams(form).toString() })
  if (res.status >= 500 || res.status === 429) throw new Error('Kroger is busy')
  if (!res.ok) return undefined
  const x = await res.json() as { access_token?: string; refresh_token?: string; expires_in?: number }
  return x.access_token ? { a: x.access_token, ...(x.refresh_token ? { r: x.refresh_token } : {}), e: now + (x.expires_in ?? 1800) * 1000 } : undefined
}
/** Our own key for looking up stores and products. It is about nobody, so it may stay in memory for its half hour. */
let ours: (Keys & { id: string }) | undefined
async function ourKey(s: Ready, get: typeof fetch, now: number): Promise<string> {
  if (ours && ours.id === s.KROGER_CLIENT_ID && ours.e > now + 60_000) return ours.a
  const k = await token(s, { grant_type: 'client_credentials', scope: 'product.compact' }, get, now)
  if (!k) throw new Error('Kroger does not know our key')
  ours = { ...k, id: s.KROGER_CLIENT_ID }
  return k.a
}
export const forgetKey = () => { ours = undefined }
async function ask(s: Ready, path: string, q: Record<string, string>, get: typeof fetch, now: number): Promise<any[]> {
  const res = await get(`${api(s)}${path}?${new URLSearchParams(q)}`, { signal: wait(), headers: { Authorization: `Bearer ${await ourKey(s, get, now)}`, Accept: 'application/json' } })
  if (res.status === 401) forgetKey()
  // no match is an empty answer, and Kroger calls some odd words a bad request
  if (res.status === 400 || res.status === 404) return []
  if (!res.ok) throw new Error('Kroger is busy')
  const { data } = await res.json() as { data?: unknown }
  return Array.isArray(data) ? data : []
}
const str = (x: unknown, n = 160): string | undefined => (typeof x === 'string' && x.trim() ? x.trim().slice(0, n) : undefined)
const cash = (x: unknown): number | undefined => (typeof x === 'number' && x > 0 && x < 10_000 ? x : undefined)
/** Kroger takes 3 letters to 8 words. */
export const term = (x: unknown): string | undefined => { const t = (typeof x === 'string' ? x : '').replace(/[^\p{L}\p{N}%&' -]/gu, ' ').trim().split(/\s+/).slice(0, 8).join(' ').slice(0, 80); return t.length >= 3 ? t : undefined }
export function aisleOf(x: any): Aisle | undefined {
  const a = (Array.isArray(x) ? x : [])[0], said = str(a?.description, 40), num = /^\d{1,3}$/.test(String(a?.number ?? '')) ? Number(a.number) : undefined
  // "AISLE 12" or nothing but a number is an aisle with a number. "PRODUCE" has a number too, but no sign with it
  const n = said && !/aisle/i.test(said) ? undefined : num || Number(said?.match(/\d{1,3}/)?.[0]) || undefined, name = n ? `Aisle ${n}` : said && said.charAt(0).toUpperCase() + said.slice(1).toLowerCase()
  const bay = Number(a?.bayNumber)
  return name ? { name, ...(n ? { n } : {}), ...(a.side === 'L' || a.side === 'R' ? { side: a.side } : {}), ...(Number.isInteger(bay) && bay > 0 && bay < 200 ? { bay } : {}) } : undefined
}
export function product(x: any): Product | undefined {
  const upc = str(x?.upc, 13), name = str(x?.description), item = x?.items?.[0]
  // the app never sells or suggests alcohol
  if (!upc || !/^\d{13}$/.test(upc) || !name || (Array.isArray(x.categories) && x.categories.some((c: unknown) => /adult beverage|beer|wine|liquor|spirits/i.test(String(c))))) return undefined
  const front = (Array.isArray(x.images) ? x.images : []).find((i: any) => i?.perspective === 'front') ?? x.images?.[0], sizes: any[] = Array.isArray(front?.sizes) ? front.sizes : []
  const img = str((sizes.find((z) => z?.size === 'small') ?? sizes.find((z) => z?.size === 'medium') ?? sizes[0])?.url, 300)
  const price = cash(item?.price?.regular), promo = cash(item?.price?.promo), brand = str(x.brand, 60), size = str(item?.size, 40), aisle = aisleOf(x.aisleLocations)
  return {
    upc, name, ...(brand ? { brand } : {}), ...(size ? { size } : {}), ...(price ? { price } : {}), ...(promo && price && promo < price ? { promo } : {}),
    ...(img && /^https:\/\/([a-z0-9-]+\.)*kroger\.com\//.test(img) ? { img } : {}), ...(item?.inventory?.stockLevel === 'TEMPORARILY_OUT_OF_STOCK' ? { out: true as const } : {}), ...(aisle ? { aisle } : {}),
  }
}
/** Kroger's list also has warehouses, pharmacies and made-up places for its own planning ("Harris Teeter - - Unused Spoke"). Nobody can shop there. */
const NO_SHOP = /\b(?:spoke|shed|forecast|trans|warehouse|clinics?|pharmacy|distribution|fulfillment|unused|fuel)\b/i
/** "Kroger - Kroger On the Rhine" is "Kroger On the Rhine". */
const shopName = (s?: string) => { const [chain, ...rest] = (s ?? '').split(' - '), place = rest.join(' - ').trim(), flat = (x: string) => x.toLowerCase().replace(/[^a-z]/g, ''); return !place ? s : flat(place).startsWith(flat(chain)) ? place : `${chain.trim()} ${place}` }
const shop = (x: any): Shop | undefined => {
  const id = str(x?.locationId, 8), name = shopName(str(x?.name, 80)), a = x?.address
  if (!name || NO_SHOP.test(name)) return undefined
  return id && /^[A-Za-z0-9]{8}$/.test(id) && name ? { id, name, address: [str(a?.addressLine1, 80), str(a?.city, 40), str(a?.state, 2)].filter(Boolean).join(', ') } : undefined
}

// ---- what the app can ask ------------------------------------------------------------------------------------------
export async function kroger(req: Request, setup: KrogerSetup, get: typeof fetch, headers: Record<string, string>, now = Date.now()): Promise<Response> {
  const url = new URL(req.url), path = url.pathname.slice('/kroger'.length)
  const no = (status: number) => new Response(null, { status, headers })
  const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { ...headers, 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' } })
  // without the two keys everything here is simply not there
  if (!setup.KROGER_CLIENT_ID || !setup.KROGER_CLIENT_SECRET || !setup.APP_URL) return no(404)
  const s = setup as Ready, back = `${url.origin}/kroger/back`
  const go = (to: string) => new Response(null, { status: 302, headers: { Location: to, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } })

  if (req.method === 'GET' && path === '/start') {
    const state = url.searchParams.get('state') ?? ''
    if (!STATE.test(state)) return no(400)
    return go(`${api(s)}/connect/oauth2/authorize?${new URLSearchParams({ scope: 'cart.basic:write', response_type: 'code', client_id: s.KROGER_CLIENT_ID, redirect_uri: back, state })}`)
  }
  if (req.method === 'GET' && path === '/back') {
    const state = url.searchParams.get('state') ?? '', code = url.searchParams.get('code')
    if (!STATE.test(state)) return no(400)
    // behind the #, so the key is never sent to a server or written in its log
    const home = (q: Record<string, string>) => go(`${s.APP_URL}#/kroger?${new URLSearchParams({ state, ...q })}`)
    if (!code || code.length > 2000) return home({ no: url.searchParams.get('error') === 'access_denied' ? 'denied' : 'failed' })
    try {
      const k = await token(s, { grant_type: 'authorization_code', code, redirect_uri: back }, get, now)
      return home(k ? { key: await lock(k, s.KROGER_CLIENT_SECRET) } : { no: 'failed' })
    } catch { return home({ no: 'failed' }) }
  }
  if (req.method !== 'POST') return no(404)
  if (req.headers.get('Origin') !== s.ALLOW_ORIGIN) return no(403)
  const text = await req.text()
  if (text.length > 30_000) return no(413)
  let body: any
  try { body = JSON.parse(text) } catch { return no(400) }

  try {
    if (path === '/stores') {
      if (!/^\d{5}$/.test(String(body?.zip))) return no(400)
      const list = await ask(s, '/locations', { 'filter.zipCode.near': String(body.zip), 'filter.radiusInMiles': '25', 'filter.limit': '30' }, get, now)
      return json({ stores: list.flatMap((x) => shop(x) ?? []).slice(0, 10) })
    }
    if (path === '/find') {
      if (!/^[A-Za-z0-9]{8}$/.test(String(body?.store)) || !Array.isArray(body.words) || !body.words.length || body.words.length > MAX_WORDS) return no(400)
      await ourKey(s, get, now) // once, before all the searches start together
      const how = body.mode === 'DELIVERY' ? 'dth' : 'csp'
      const found = await Promise.all((body.words as unknown[]).map(async (w): Promise<Product[] | null> => {
        const t = term(w)
        if (!t) return []
        const look = async () => (await ask(s, '/products', { 'filter.term': t, 'filter.locationId': String(body.store), 'filter.fulfillment': how, 'filter.limit': '12' }, get, now)).flatMap((x) => product(x) ?? [])
        // now and then Kroger drops one of many, and answers it the next moment
        try { return await look() } catch { try { return await look() } catch { return null } }
      }))
      return found.every((x) => x === null) ? no(502) : json({ found })
    }
    if (path === '/add') {
      const items = Array.isArray(body?.items) ? body.items : []
      if (!items.length || items.length > MAX_CART || !items.every((x: any) => /^\d{13}$/.test(String(x?.upc)) && Number.isInteger(x.n) && x.n > 0 && x.n <= 24)) return no(400)
      let k = await unlock(body.key, s.KROGER_CLIENT_SECRET), fresh = false
      if (!k) return no(401)
      const renew = async () => { const next = k?.r ? await token(s, { grant_type: 'refresh_token', refresh_token: k.r }, get, now) : undefined; if (next) { k = { ...next, r: next.r ?? k?.r }; fresh = true } return !!next }
      if (k.e < now + 60_000 && !(await renew())) return no(401)
      const put = () => get(`${api(s)}/cart/add`, { method: 'PUT', signal: wait(), headers: { Authorization: `Bearer ${k!.a}`, 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ items: items.map((x: any) => ({ upc: String(x.upc), quantity: x.n, modality: body.mode === 'DELIVERY' ? 'DELIVERY' : 'PICKUP' })) }) })
      // 'unsure': nobody knows if it arrived, so the app must not just send it again
      let res: Response
      const say = async (out: 'yes' | 'no' | 'unsure' | 'signin') => json({ out, ...(fresh ? { key: await lock(k!, s.KROGER_CLIENT_SECRET) } : {}) })
      try {
        res = await put()
        if (res.status === 401 && !fresh) { if (!(await renew())) return no(401); res = await put() }
      } catch { return say('unsure') }
      return say(res.ok ? 'yes' : res.status === 401 || res.status === 403 ? 'signin' : res.status >= 500 ? 'unsure' : 'no')
    }
  } catch { return no(502) }
  return no(404)
}
