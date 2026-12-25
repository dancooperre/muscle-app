import type { Food, FoodCat, Nutri } from '../data/foods'
import { cleanNutri, kindOf } from './foods'

/** The number under the bars, checked with its last digit, so a misread is caught before it is looked up. */
export function readCode(text: string): string | undefined {
  const d = text.replace(/[\s-]/g, '')
  if (!/^\d+$/.test(d)) return undefined
  if (d.length === 8 && checkDigit(d)) return d
  if (d.length === 8 && /^[01]/.test(d)) { const a = expandE(d); return checkDigit(a) ? a : undefined }
  return [12, 13, 14].includes(d.length) && checkDigit(d) ? d : undefined
}
/** The product number inside a QR code on a pack (GS1 Digital Link), such as https://brand.com/01/00012345678905. The link itself is never opened. */
export function codeInLink(text: string): string | undefined {
  const m = /^https?:\/\/[^?#]*\/(?:01|gtin)\/(\d{8,14})(?:[/?#]|$)/i.exec(text.trim())
  // the zeros in front only fill it up to 14 digits
  return m ? readCode(m[1].length === 14 ? m[1].replace(/^0{1,2}/, '') : m[1]) : undefined
}
/** The number under the bars, read as words from a photo where the bars themselves could not be read. */
export function codeInText(text: string): string | undefined {
  for (const l of text.split('\n')) for (const m of l.matchAll(/(?<![\d-])\d(?:[ ]{0,3}\d){11,12}(?![\d-])/g)) { const c = readCode(m[0]); if (c && !/^(\d)\1+$/.test(c)) return c }
  return undefined
}
/** The short UPC-E code on small packs, written out as the full UPC-A number it stands for. */
export function expandE(e: string): string {
  const [n, a, b, c, d, f, x, k] = e
  if (/[012]/.test(x)) return n + a + b + x + '0000' + c + d + f + k
  if (x === '3') return n + a + b + c + '00000' + d + f + k
  if (x === '4') return n + a + b + c + d + '00000' + f + k
  return n + a + b + c + d + f + '0000' + x + k
}
export function checkDigit(d: string): boolean {
  let s = 0
  for (let i = d.length - 2, w = 3; i >= 0; i--, w = 4 - w) s += Number(d[i]) * w
  return (10 - (s % 10)) % 10 === Number(d[d.length - 1])
}
/** 012345678905 and 0012345678905 are the same product. */
export const sameCode = (a: string, b: string): boolean => a.replace(/^0+/, '') === b.replace(/^0+/, '')

/** "2 tbsp (32 g)" on the label tells what a spoon of it weighs. Undefined for "32 g". */
export function servingWords(v: unknown): string | undefined {
  const m = /^(\d+(?:\.\d+)?|\d+\/\d+|\d+ \d+\/\d+)\s*(cups?|tbsp|tsp|tablespoons?|teaspoons?|slices?|cookies|cookie|crackers?|pieces?|bars?|bottles?|cans?|scoops?|pouch|packets?)\b/i.exec(typeof v === 'string' ? v.trim() : '')
  return m && !/^0+$/.test(m[1]) ? `${m[1]} ${m[2].toLowerCase().replace(/^tablespoons?$/, 'tbsp').replace(/^teaspoons?$/, 'tsp')}` : undefined
}
export const KEEP_MS = 90 * 864e5
export const PER_MINUTE = 15
export const FIELDS = 'product_name,product_name_en,brands,categories_tags,nutriments,serving_size,serving_quantity,product_quantity,allergens_tags,traces_tags'
/** The whole request. The barcode number is the only thing in it that depends on the user. */
export const lookupUrl = (code: string): string => `https://world.openfoodfacts.org/api/v2/product/${code}?fields=${FIELDS}`
export const LOOKUP_INIT: RequestInit = { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' }

export type Lookup = { ok: 'found'; food: Food } | { ok: 'unknown' | 'offline' | 'busy'; /** they know the product, but not its numbers */ name?: string }
const times: number[] = []
/** One lookup for each scan, and never more than their limit of 15 a minute. */
export async function lookup(code: string, saved: Food[], get: typeof fetch = fetch, now = Date.now()): Promise<Lookup> {
  const old = saved.find((f) => f.code && sameCode(f.code, code))
  if (old && (!old.off || old.fixed || now - (old.at ?? 0) < KEEP_MS)) return { ok: 'found', food: old }
  while (times.length && now - times[0] >= 60000) times.shift()
  if (times.length >= PER_MINUTE) return old ? { ok: 'found', food: old } : { ok: 'busy' }
  times.push(now)
  try {
    const r = await get(lookupUrl(code), { ...LOOKUP_INIT, signal: AbortSignal.timeout(12000) })
    if (r.status === 429) return old ? { ok: 'found', food: old } : { ok: 'busy' }
    if (r.status === 404) return { ok: 'unknown' }
    if (!r.ok) return old ? { ok: 'found', food: old } : { ok: 'offline' }
    const body: unknown = await r.json(), food = fromOff(code, body, now), name = food ? undefined : nameOf(body)
    return food ? { ok: 'found', food } : { ok: 'unknown', ...(name ? { name } : {}) }
  } catch { return old ? { ok: 'found', food: old } : { ok: 'offline' } }
}
export const forgetLookups = () => { times.length = 0 }

const n = (v: unknown): number | undefined => { const x = typeof v === 'string' && v.trim() ? Number(v) : v; return typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : undefined }
const CAT_OF: [RegExp, FoodCat][] = [
  [/alcoholic|beers|wines|spirits/, 'alcohol'], [/plant-based-milk|milks\b|yogurts|yoghurts|cheeses|dairies/, 'dairy'], [/beverages|sodas|juices|waters|teas\b|coffees/, 'drink'], [/nut-butters|nuts|seeds/, 'nuts'], [/legumes|beans|lentils|chickpeas/, 'beans'],
  [/crisps|chips|salty-snacks/, 'snack'], [/candies|chocolates|biscuits|cakes|confectioneries|desserts|sweet-snacks|ice-creams|sweet-spreads|cookies/, 'sweet'], [/seafood|fishes|tunas|salmons/, 'fish'], [/oils|fats\b|butters|dressings|mayonnaise/, 'fat'], [/sauces|condiments/, 'sauce'],
  [/meals|pizzas|soups|sandwiches/, 'meal'], [/fruits\b/, 'fruit'], [/vegetables\b/, 'veg'], [/meats|poultr|eggs|hams|sausages/, 'protein'], [/cereals|breads|pastas|rices|oats/, 'grain'],
]
const PLAIN = /plain|natural|unsweetened|fresh|frozen-fruits|frozen-vegetables|whole-milks|semi-skimmed-milks|skimmed-milks/
/** The name with the brand, also when the numbers are missing. */
function nameOf(body: unknown): string | undefined {
  const p = (body as { product?: Record<string, unknown> } | null)?.product
  const name = [p?.product_name_en, p?.product_name].find((x): x is string => typeof x === 'string' && !!x.trim())?.trim()
  const brand = typeof p?.brands === 'string' ? p.brands.split(',')[0].trim() : ''
  return name && (brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${name}, ${brand}` : name).slice(0, 80)
}
/** Turn their answer into a food. Missing numbers stay missing. */
export function fromOff(code: string, body: unknown, now = Date.now()): Food | undefined {
  const p = (body as { product?: Record<string, unknown> } | null)?.product
  if (!p || typeof p !== 'object') return undefined
  const nu = (p.nutriments ?? {}) as Record<string, unknown>
  const g = (k: string) => n(nu[`${k}_100g`])
  const kj = g('energy-kj') ?? g('energy')
  const kcal = g('energy-kcal') ?? (kj === undefined ? undefined : Math.round(kj / 4.184))
  const tags = Array.isArray(p.categories_tags) ? p.categories_tags.filter((x) => typeof x === 'string').join(' ') : ''
  const name = nameOf(body)
  const cat = CAT_OF.find(([r]) => r.test(tags))?.[1] ?? 'meal'
  const total = g('sugars'), added = g('added-sugars')
  const plainMilk = cat === 'dairy' && !!total && total <= 5.5 && !/flavou?red|chocolate|sweetened-(?!un)/.test(tags.replace(/unsweetened/g, ''))
  const plainProduce = (cat === 'fruit' || cat === 'veg') && PLAIN.test(tags)
  const sodium = g('sodium') ?? (g('salt') === undefined ? undefined : g('salt')! / 2.5)
  const per = cleanNutri({ kcal, protein: g('proteins'), carbs: g('carbohydrates'), fat: g('fat'), fiber: g('fiber'), sugar: added ?? (plainMilk || plainProduce ? 0 : total), sat: g('saturated-fat'), sodium: sodium === undefined ? undefined : Math.round(sodium * 1000) } satisfies Record<keyof Nutri, unknown>)
  if (!name || !per) return undefined
  const serving = n(p.serving_quantity), pack = n(p.product_quantity)
  return {
    id: `b${code}`, code, off: true, at: now, name, cat, kind: kindOf(name, tags.replace(/en:/g, '').replace(/-/g, ' ')), portion: serving ? servingWords(p.serving_size) ?? '1 serving' : cat === 'drink' ? '1 glass' : '100 g', grams: serving && serving <= 2000 ? serving : cat === 'drink' ? 250 : 100, per,
    whole: ['fruit', 'veg', 'beans', 'nuts'].includes(cat) || /whole-?grain|wholemeal|whole-wheat|oat-flakes|rolled-oats/.test(tags), goodFat: cat === 'fish' || (cat === 'nuts' && !/salted/.test(tags)) || /olive-oils|vegetable-oils/.test(tags),
    has: [p.allergens_tags, p.traces_tags].flatMap((x) => (Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string') : [])).slice(0, 40),
    milky: /milks\b/.test(tags), ...(pack && pack <= 1e5 ? { pack } : {}),
  }
}
