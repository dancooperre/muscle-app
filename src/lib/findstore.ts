import { STORES, type Store } from '../data/stores'
import { KROGER_FAMILY, MORE_STORES } from '../data/morestores'

/**
 * Any store they type (Dan, January 1, 2027: "give them the option to type it in to see if you can locate that store").
 * It is matched on the phone. A store of the Kroger family gives real prices, a store we know opens its own site, and
 * any other name is kept as they typed it. We only connect to what a store opens to apps, never to its inside systems.
 */
export type Found = { kind: 'kroger'; name: string } | { kind: 'store'; name: string; id: string } | { kind: 'own'; name: string; id: string }
const tidy = (s: string): string => s.replace(/\s+/g, ' ').trim().slice(0, 40)
const key = (s: string): string => s.normalize('NFD').toLowerCase().replace(/&/g, 'and').replace(/[^\p{L}\p{N}]+/gu, '').replace(/(?:supermarkets?|grocery|groceries|foodstores?|stores?)$/, '')
/** One letter wrong, missing, extra or swapped. */
function near(a: string, b: string): boolean {
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  const x = a.slice(i), y = b.slice(i)
  return x.slice(1) === y || x === y.slice(1) || x.slice(1) === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2))
}
const KNOWN: { f: Found; keys: string[] }[] = [
  ...KROGER_FAMILY.map((name) => ({ f: { kind: 'kroger' as const, name }, keys: [key(name)] })),
  ...[...STORES, ...MORE_STORES].filter((s) => s.id !== 'kroger').map((s) => ({ f: { kind: 'store' as const, name: s.name, id: s.id }, keys: [key(s.name)] })),
]
/** What we know that looks like it, best first. What they typed is always the last choice, unless we know that very store. */
export function findStore(typed: string): Found[] {
  const name = tidy(typed), k = key(name)
  if (k.length < 2) return []
  const score = (x: string) => (x === k ? 0 : x.startsWith(k) ? 1 : k.length > 3 && x.length > 3 && k.startsWith(x) ? 2 : near(x, k) ? 3 : k.length > 3 && x.includes(k) ? 4 : 9)
  const hits = KNOWN.map(({ f, keys }) => ({ f, at: Math.min(...keys.map(score)) })).filter((x) => x.at < 9).sort((a, b) => a.at - b.at)
  return [...hits.slice(0, 5).map((x) => x.f), ...(hits[0]?.at === 0 ? [] : [{ kind: 'own' as const, name, id: `my:${name}` }])]
}
/** The store behind `food.store`. One they typed has a name and no address. */
export function storeNamed(id?: string): (Omit<Store, 'url'> & { url?: string }) | undefined {
  return id?.startsWith('my:') ? { id, name: id.slice(3) } : [...STORES, ...MORE_STORES].find((s) => s.id === id)
}
/** Opens only after a tap. The map sees the name of the store, and the phone's own map knows where they are. */
export const mapLink = (name: string): string => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} grocery store`)}`
export const siteLink = (name: string): string => `https://www.google.com/search?q=${encodeURIComponent(`${name} grocery store official site`)}`
