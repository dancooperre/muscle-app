import { blockedBy } from './allergens'
import { dietBlocks } from './diet'
import type { FoodState, ShopItem } from './food'
import { pushServer } from './pushsync'
import { gramsOf, ingredientOf } from './prices'
import { searchWords } from '../data/stores'
import type { Profile } from './types'

/**
 * Fill a Kroger cart from the shopping list (Dan, December 31, 2026). They sign in at Kroger, look over what we found,
 * change it, and tap once to add it. Nothing is ever ordered or paid here: that always happens at Kroger.
 * The Kroger key is locked by our server (server/src/kroger.ts). It stays on this phone, apart from everything else that
 * is saved, so it is never in a backup file.
 */
/** Off for everyone until Dan has tried it. `/#/kroger?test=1` switches it on for one phone, `?test=0` off again. */
export const KROGER_LIVE = false
const TEST = 'muscle-kroger-test', KEY = 'muscle-kroger', ASKED = 'muscle-kroger-asked'
const read = (k: string): string | undefined => { try { return localStorage.getItem(k) ?? undefined } catch { return undefined } }
const write = (k: string, v?: string): void => { try { if (v === undefined) localStorage.removeItem(k); else localStorage.setItem(k, v) } catch { /* no storage: they sign in again next time */ } }
export const krogerOn = (): boolean => !!pushServer() && (KROGER_LIVE || read(TEST) === '1')
export const setKrogerTest = (on: boolean): void => write(TEST, on ? '1' : undefined)

// ---- signing in ------------------------------------------------------------------------------------------------
export const krogerKey = (): string | undefined => read(KEY)
export const signOut = (): void => { write(KEY); write(ASKED) }
/** Everything Kroger on this phone, for "Erase all my data". */
export const forgetKroger = (): void => { signOut(); write(TEST) }
const HOUR = 3_600_000
/** The address to go to. The random word comes back with the key, so a key we did not ask for is never used. */
export function signInUrl(now = Date.now()): string {
  const state = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/\+/g, '-').replace(/\//g, '_')
  write(ASKED, `${now}.${state}`)
  return `${pushServer()}/kroger/start?state=${state}`
}
export const isWaiting = (now = Date.now()): boolean => { const at = Number(read(ASKED)?.split('.')[0]); return at > now - HOUR && at <= now }
/**
 * Takes the key that came back. `other` means this is a different browser than the one that asked: an app on the iPhone
 * home screen can come back in Safari. Then they copy the code from there into the app.
 */
export function takeKey(state: string | null, key: string | null, now = Date.now()): 'in' | 'other' {
  if (!state || !key || !isWaiting(now) || read(ASKED)?.split('.')[1] !== state) return 'other'
  write(KEY, key); write(ASKED)
  return 'in'
}
export const codeOf = (state: string, key: string): string => `${state}.${key}`
export const takeCode = (code: string, now = Date.now()): boolean => { const [state, key] = code.trim().split('.'); return !!key && takeKey(state, key, now) === 'in' }

// ---- asking our server -------------------------------------------------------------------------------------------
export interface Shop { id: string; name: string; address: string }
export interface Product { upc: string; name: string; brand?: string; size?: string; price?: number; promo?: number; img?: string; out?: true }
export type Mode = 'PICKUP' | 'DELIVERY'
export interface KrogerState { store?: Shop; mode?: Mode; /** what they picked before, by the word on the list */ picks?: Record<string, string>; /** what went to the cart, so it is not added twice by accident */ sent?: { at: number; names: string[] } }
async function post<T>(path: string, body: unknown, get: typeof fetch): Promise<{ status: number; data?: T }> {
  try {
    const res = await get(`${pushServer()}/kroger${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    return { status: res.status, ...(res.ok ? { data: await res.json() as T } : {}) }
  } catch { return { status: 0 } }
}
/** Undefined when it did not work, an empty list when there is no store near. */
export const findStores = async (zip: string, get: typeof fetch = fetch): Promise<Shop[] | undefined> => (await post<{ stores: Shop[] }>('/stores', { zip }, get)).data?.stores
/** Only the names of foods and the store are sent. `null` for one word: Kroger did not answer for it. */
export async function findProducts(words: string[], store: string, mode: Mode, get: typeof fetch = fetch): Promise<(Product[] | null)[]> {
  const parts: string[][] = []
  for (let i = 0; i < words.length; i += 20) parts.push(words.slice(i, i + 20))
  const out: (Product[] | null)[] = []
  for (const p of parts) out.push(...((await post<{ found: (Product[] | null)[] }>('/find', { words: p, store, mode }, get)).data?.found ?? p.map(() => null)))
  return out
}
export type Added = 'yes' | 'no' | 'unsure' | 'signin' | 'busy'
export async function addToCart(items: { upc: string; n: number }[], mode: Mode, get: typeof fetch = fetch): Promise<Added> {
  const { status, data } = await post<{ out: Exclude<Added, 'busy'>; key?: string }>('/add', { key: krogerKey(), items, mode }, get)
  if (data?.key) write(KEY, data.key)
  const out = data?.out ?? (status === 401 ? 'signin' : status === 0 ? 'unsure' : 'busy')
  if (out === 'signin') write(KEY)
  return out
}

// ---- from the list to products -------------------------------------------------------------------------------------
export interface Line { id: string; /** on the list */ name: string; word: string; found: Product[] | null; upc?: string; n: number; on: boolean; /** it went to the cart in the last days */ again?: true }
type Eaters = readonly Pick<Profile, 'allergies' | 'allergyOther' | 'eats'>[]
/** Everyone who eats from this shopping: the person and the family they cook for. */
export const eatersFor = (p: Partial<Profile>, f: Pick<FoodState, 'family'>): Eaters => [p as Profile, ...(f.family?.people ?? [])]
/** Why we do not pick this product ourselves. A name says little about what is in it, so they still read the label. */
export const against = (x: Product, all: Eaters): string[] => [...new Set(all.flatMap((p) => { const t = `${x.brand ?? ''} ${x.name}`; return [...blockedBy(t, p), ...dietBlocks(t, p)] }))]
const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2).map((w) => w.replace(/(?:es|s)$/, ''))
/** What we would take: what they took before, or the one that fits the words best, in Kroger's own order. */
export function bestOf(name: string, found: readonly Product[], all: Eaters, before?: string): Product | undefined {
  const fine = found.filter((x) => !against(x, all).length), had = fine.find((x) => x.upc === before && !x.out)
  if (had) return had
  const want = words(name), fit = (x: Product) => { const has = new Set(words(x.name)); return want.filter((w) => has.has(w)).length / Math.max(1, want.length) - (x.out ? 1 : 0) - (x.price ? 0 : 0.5) }
  const best = fine.reduce<Product | undefined>((a, b) => (a && fit(a) >= fit(b) ? a : b), undefined)
  // not one word of it: better to ask than to buy something else
  return best && fit(best) > 0 ? best : undefined
}
const G: Record<string, number> = { oz: 28.3495, lb: 453.592, g: 1, kg: 1000 }, ML: Record<string, number> = { 'fl oz': 29.5735, gal: 3785.41, qt: 946.353, pt: 473.176, l: 1000, ml: 1 }
/** What is in one pack: "1 gal", "16 oz", "12 ct", "4 ct / 6 oz". */
export function packOf(size = ''): { g?: number; ml?: number; ct?: number } {
  const out: { g?: number; ml?: number; ct?: number } = {}
  for (const m of size.toLowerCase().matchAll(/(\d+(?:\.\d+)?|\d*\.\d+)\s*(fl\.?\s*oz|oz|lbs?|kg|g|gal|qt|pt|ml|l|ct|count|each|ea)\b/g)) {
    const n = Number(m[1]), u = m[2].replace(/^fl.*/, 'fl oz').replace('lbs', 'lb')
    if (!(n > 0)) continue
    if (G[u]) out.g ??= n * G[u]; else if (ML[u]) out.ml ??= n * ML[u]; else out.ct ??= n
  }
  // "4 ct / 6 oz" is four of 6 oz
  if (out.ct && out.ct > 1 && /ct\s*\/\s*[\d.]+/.test(size.toLowerCase())) { if (out.g) out.g *= out.ct; if (out.ml) out.ml *= out.ct }
  return out
}
export const MAX_PACKS = 12
/** How many packs cover the amount on the list. One when nobody can tell. `piece`: grams of one. */
export function packsFor(x: Pick<ShopItem, 'name' | 'amount' | 'unit'>, size: string | undefined, piece?: number): number {
  if (!x.amount || !x.unit) return 1
  const p = packOf(size), i = ingredientOf(x.name), one = i?.each ?? piece, g = gramsOf(x.amount, x.unit, i, piece)
  const has = x.unit === 'piece' && p.ct ? x.amount / p.ct
    : g && p.g ? g / p.g
      : g && p.ml ? g / (p.ml * (i?.dens ?? 1))
        : g && p.ct && one ? g / one / p.ct : 1
  // a spoon short is no reason for a second pack
  return Math.min(MAX_PACKS, Math.max(1, Math.ceil(has - 0.1)))
}
const DAYS = 3 * 864e5
export const sentLately = (k: KrogerState | undefined, name: string, now = Date.now()): boolean => !!k?.sent && k.sent.at > now - DAYS && k.sent.names.includes(name.toLowerCase())
export function lineFor(x: ShopItem, found: Product[] | null, all: Eaters, k: KrogerState | undefined, piece?: number, now = Date.now()): Line {
  const best = found ? bestOf(x.name, found, all, k?.picks?.[x.name.toLowerCase()]) : undefined, again = sentLately(k, x.name, now)
  return { id: x.id, name: x.name, word: searchWords(x.name), found, ...(best ? { upc: best.upc } : {}), n: packsFor(x, best?.size, piece), on: !!best && !again, ...(again ? { again: true as const } : {}) }
}
export const chosen = (l: Line): Product | undefined => l.found?.find((x) => x.upc === l.upc)
export const costs = (x: Product): number | undefined => x.promo ?? x.price
/** What goes to Kroger. The same product for two lines is one line there. */
export function cartOf(lines: readonly Line[]): { upc: string; n: number }[] {
  const by = new Map<string, number>()
  for (const l of lines) if (l.on && l.upc) by.set(l.upc, Math.min(24, (by.get(l.upc) ?? 0) + l.n))
  return [...by].map(([upc, n]) => ({ upc, n }))
}
/** After it is in the cart: remember the products they took, and that these went. */
export function afterSending(f: FoodState, lines: readonly Line[], now = Date.now()): FoodState {
  const went = lines.filter((l) => l.on && l.upc), k = f.kroger, old = k?.sent && k.sent.at > now - DAYS ? k.sent.names : []
  return { ...f, store: 'kroger', kroger: { ...k, picks: Object.fromEntries([...Object.entries(k?.picks ?? {}), ...went.map((l) => [l.name.toLowerCase(), l.upc!] as const)].slice(-300)), sent: { at: now, names: [...new Set([...old, ...went.map((l) => l.name.toLowerCase())])].slice(-300) } } }
}
/** They are in the basket now, so they are done on the list. */
export const tickOff = (f: FoodState, ids: readonly string[]): FoodState => ({ ...f, shopping: f.shopping.map((x) => (ids.includes(x.id) ? { ...x, done: true } : x)) })
export function cleanKroger(v: unknown): KrogerState | undefined {
  if (!v || typeof v !== 'object') return undefined
  const x = v as Record<string, any>, t = (y: unknown, n: number) => (typeof y === 'string' && y ? y.slice(0, n) : undefined), out: KrogerState = {}
  if (/^[A-Za-z0-9]{8}$/.test(String(x.store?.id)) && t(x.store?.name, 80)) out.store = { id: String(x.store.id), name: t(x.store.name, 80)!, address: t(x.store.address, 160) ?? '' }
  if (x.mode === 'PICKUP' || x.mode === 'DELIVERY') out.mode = x.mode
  if (x.picks && typeof x.picks === 'object') { const l = Object.entries(x.picks).filter(([k, u]) => k.length <= 60 && /^\d{13}$/.test(String(u))) as [string, string][]; if (l.length) out.picks = Object.fromEntries(l.slice(-300)) }
  if (typeof x.sent?.at === 'number' && Number.isFinite(x.sent.at) && Array.isArray(x.sent.names)) out.sent = { at: x.sent.at, names: x.sent.names.flatMap((n: unknown) => t(n, 60) ?? []).slice(-300) }
  return Object.keys(out).length ? out : undefined
}
