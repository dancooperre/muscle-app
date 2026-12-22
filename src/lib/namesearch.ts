import type { Food } from '../data/foods'
import { FIELDS, fromOff, LOOKUP_INIT } from './barcode'

/**
 * Finds a product by its name at Open Food Facts. Only the words in the box are sent, and only after a tap on Search:
 * they do not allow searching while someone types, and 10 searches a minute is their limit.
 */
export const SEARCHES = 10
export const searchUrl = (q: string): string => `https://world.openfoodfacts.org/cgi/search.pl?${new URLSearchParams({ search_terms: q, search_simple: '1', action: 'process', json: '1', page_size: '15', fields: `code,${FIELDS}` })}`
/** Their newer search, used when the first one does not answer. */
export const backupUrl = (q: string): string => `https://search.openfoodfacts.org/search?${new URLSearchParams({ q, page_size: '15', fields: `code,${FIELDS}` })}`
export const tidyQuery = (q: string): string => q.replace(/[^\p{L}\d\s'&%-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)

export type Found = { ok: 'found'; foods: Food[] } | { ok: 'none' | 'offline' | 'busy' }
const times: number[] = []
export const forgetSearches = () => { times.length = 0 }
export async function findByName(text: string, get: typeof fetch = fetch, now = Date.now()): Promise<Found> {
  const q = tidyQuery(text)
  if (q.length < 2) return { ok: 'none' }
  while (times.length && now - times[0] >= 60000) times.shift()
  if (times.length >= SEARCHES) return { ok: 'busy' }
  times.push(now)
  let busy = false
  for (const url of [searchUrl(q), backupUrl(q)]) {
    try {
      const r = await get(url, { ...LOOKUP_INIT, signal: AbortSignal.timeout(15000) })
      if (r.status === 429) { busy = true; continue }
      if (!r.ok) continue
      const b = (await r.json()) as { products?: unknown; hits?: unknown }, list = Array.isArray(b.products) ? b.products : Array.isArray(b.hits) ? b.hits : undefined
      if (!list) continue
      const foods = readProducts(list, now)
      return foods.length ? { ok: 'found', foods } : { ok: 'none' }
    } catch { /* try the other one */ }
  }
  return { ok: busy ? 'busy' : 'offline' }
}
/** Products without calories or protein are left out, because they are no use here. The same product twice is shown once. */
export function readProducts(list: unknown[], now = Date.now()): Food[] {
  const out = new Map<string, Food>()
  for (const x of list) {
    if (typeof x !== 'object' || !x) continue
    const p = x as Record<string, unknown>, code = String(p.code ?? '')
    if (!/^\d{6,14}$/.test(code)) continue
    const f = fromOff(code, { product: { ...p, brands: Array.isArray(p.brands) ? p.brands.join(',') : p.brands } }, now)
    if (f && !out.has(f.name.toLowerCase())) out.set(f.name.toLowerCase(), f)
  }
  return [...out.values()].slice(0, 10)
}
