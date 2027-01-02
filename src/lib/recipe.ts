import { scoopsOf } from './powder'
import { ALSO, FOODS, type Food, type FoodCat, type Nutri } from '../data/foods'
import { knowFood, saysMore } from './knowfood'
import { byId, CATS, cleanNutri, searchFoods, stemWord, words } from './foods'

/** One line of a recipe. It keeps its own numbers, so it still works if the food is removed later. */
export interface RecipeItem { name: string; grams: number; per: Nutri; cat: FoodCat; whole?: boolean; goodFat?: boolean; /** a food from our own list */ id?: string }
export interface Recipe { id: string; name: string; serves: number; items: RecipeItem[] }

export const itemFrom = (f: Food, grams: number): RecipeItem => ({ name: f.name, grams: Math.round(grams), per: f.per, cat: f.cat, ...(f.whole ? { whole: true } : {}), ...(f.goodFat ? { goodFat: true } : {}), ...(byId.has(f.id) ? { id: f.id } : {}) })

/** The recipe as one food, so it can be logged, planned and scored like any other. */
export function recipeFood(r: Recipe): Food {
  const total = Math.max(1, r.items.reduce((a, x) => a + x.grams, 0))
  const sum = (k: keyof Nutri, need: boolean) => {
    let t = 0
    for (const x of r.items) { const v = x.per[k]; if (v === undefined) { if (need) return undefined } else t += (v * x.grams) / 100 }
    return (t / total) * 100
  }
  const share = (f: (x: RecipeItem) => boolean, w: (x: RecipeItem) => number) => { const all = r.items.reduce((a, x) => a + w(x), 0); return all > 0 && r.items.filter(f).reduce((a, x) => a + w(x), 0) / all >= 0.5 }
  const has = [...new Set(r.items.flatMap((x) => (x.id && byId.get(x.id)?.has) || []))] // allergens that no name tells
  const scoops = r.items.reduce((a, x) => a + scoopsOf({ ...x, portion: '', per: x.per }, x.grams), 0) / r.serves
  return {
    plants: recipeProduce(r), ...(scoops > 0 ? { scoops } : {}),
    id: `r${r.id}`, name: r.name, cat: 'meal', ...(has.length ? { has } : {}), portion: '1 serving', grams: Math.max(1, Math.round(total / r.serves)),
    per: { kcal: sum('kcal', true)!, protein: sum('protein', true)!, carbs: sum('carbs', true)!, fat: sum('fat', true)!, fiber: sum('fiber', false), sugar: sum('sugar', true), sat: sum('sat', true), sodium: sum('sodium', true) },
    whole: share((x) => !!x.whole, (x) => x.grams), goodFat: share((x) => !!x.goodFat, (x) => x.per.fat * x.grams),
  }
}
/** Servings of fruit and vegetables in one portion of the recipe. */
export const recipeProduce = (r: Recipe): number => r.items.reduce((a, x) => a + (x.whole && ['fruit', 'veg', 'beans'].includes(x.cat) ? x.grams / 80 : 0), 0) / r.serves

// ---- reading a pasted ingredient list -------------------------------------------------------------
const FRAC: Record<string, string> = { '½': ' 1/2', '⅓': ' 1/3', '⅔': ' 2/3', '¼': ' 1/4', '¾': ' 3/4', '⅛': ' 1/8' }
const WEIGHT: Record<string, number> = { g: 1, gram: 1, grams: 1, gr: 1, kg: 1000, kilo: 1000, oz: 28.35, ounce: 28.35, ounces: 28.35, lb: 453.6, lbs: 453.6, pound: 453.6, pounds: 453.6, ml: 1, l: 1000, liter: 1000, litre: 1000 }
/** in cups */
const VOLUME: Record<string, number> = { cup: 1, cups: 1, c: 1, tbsp: 1 / 16, tablespoon: 1 / 16, tablespoons: 1 / 16, tbs: 1 / 16, tsp: 1 / 48, teaspoon: 1 / 48, teaspoons: 1 / 48 }
const COUNT = new Set(['clove', 'cloves', 'can', 'cans', 'tin', 'tins', 'slice', 'slices', 'piece', 'pieces', 'scoop', 'scoops', 'fillet', 'fillets', 'handful', 'handfuls', 'stalk', 'stalks', 'large', 'medium', 'small', 'whole', 'packet', 'package', 'pack'])
const SKIP = new Set('of a an the fresh freshly chopped diced sliced minced grated shredded crushed peeled cooked uncooked raw boneless skinless ripe large medium small whole finely roughly thinly extra virgin organic plain canned drained rinsed frozen dried ground lean optional packed heaping level about to taste for serving plus more softened melted cubed halved cut into pieces pinch dash or and with'.split(' '))
/** Grams for one of something our list only measures in cups. */
export const EACH: Record<string, number> = { Onion: 110, Carrots: 61, Garlic: 3, Broccoli: 300, 'Broccoli, raw': 300, Cucumber: 300, Zucchini: 196, Cauliflower: 575, Eggplant: 458, Cabbage: 900, Avocado: 150, 'Lettuce, romaine': 300, Strawberries: 12, 'Cherry tomatoes': 17, Mushrooms: 18, Mango: 336, Celery: 40, 'Chicken breast, raw': 174, Pineapple: 905, 'Green beans': 6 }
const firstNumber = (s: string) => { const m = /^(\d+(?:\.\d+)?)(?:\/(\d+))?/.exec(s); return m ? Number(m[1]) / Number(m[2] ?? 1) : 1 }
const cupOf = (f: Food): number => {
  const p = f.portion, n = firstNumber(p)
  if (/cup|glass/.test(p)) return f.grams / n
  if (/tbsp/.test(p)) return (f.grams / n) * 16
  if (/tsp/.test(p)) return (f.grams / n) * 48
  return f.cat === 'drink' || f.cat === 'dairy' || f.cat === 'sauce' ? 240 : f.cat === 'fat' ? 218 : f.cat === 'grain' ? 160 : 150
}
const oneOf = (f: Food): number => EACH[f.name] ?? (/cup|glass|tbsp|tsp|oz\b/.test(f.portion) ? f.grams : f.grams / firstNumber(f.portion))

/** A pinch of any of them is a few calories, so they share one food. */
const SPICE = FOODS.find((f) => f.name === 'Spices and dried herbs')

export interface ReadLine { text: string; food?: Food; grams: number; /** the amount was a guess, so point at it */ unsure: boolean }
export function readAmount(line: string): { n?: number; unit?: string; rest: string } {
  let s = line.toLowerCase().replace(/[½⅓⅔¼¾⅛]/g, (c) => FRAC[c]).replace(/^[\s\-–•*·□☐✓]+/, '').replace(/⁄/g, '/').replace(/(\d),(\d{3})\b/g, '$1$2')
  s = s.replace(/^(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(?=\d)/, '') // "2-3 eggs" counts the larger number
  s = s.replace(/^(an?|one)\s+/, '1 ').replace(/^half (?:an? )?/, '0.5 ')
  const m = /^(?:(\d+)\s+(\d+)\/(\d+)|(\d+)\/(\d+)|(\d*\.?\d+))\s*(?:x\s*)?/.exec(s)
  if (!m) return { rest: s }
  const n = m[1] ? Number(m[1]) + Number(m[2]) / Number(m[3]) : m[4] ? Number(m[4]) / Number(m[5]) : Number(m[6])
  const rest = s.slice(m[0].length), u = /^([a-z]+)\.?(?=\s|$)/.exec(rest)
  if (!Number.isFinite(n)) return { rest: s }
  return u && (WEIGHT[u[1]] || VOLUME[u[1]] || COUNT.has(u[1])) ? { n, unit: u[1], rest: rest.slice(u[0].length) } : { n, rest }
}
/** The food a line is about. Fewer words are tried until something fits; undefined when nothing does. */
export function matchFood(rest: string, own: Food[] = []): Food | undefined {
  const cooked = /cooked|canned|can\b|rotisserie|leftover/.test(rest)
  const clean = words(rest.replace(/\([^)]*\)/g, ' ').replace(/,.*$/, '')).filter((w) => !SKIP.has(w) && !/^\d+$/.test(w))
  const rawOf = (hit: Food): Food => { // a recipe starts with the raw food
    if (cooked || /, (?:raw|dry)$/.test(hit.name)) return hit
    const base = hit.name.replace(/, (?:dry|cooked with water|no skin)$/, '')
    return FOODS.find((f) => f.name === `${base}, raw` || f.name === `${base}, dry`) ?? hit
  }
  // the whole name first: a less usual food is never turned into a simpler one
  const sure = knowFood(rest.replace(/\bcooked\s*$/, '').replace(/,.*$/, ''), own)
  if (sure) return sure.noKcal && !own.includes(sure) ? undefined : rawOf(sure)
  if (/\b(?:paprika|cumin|oregano|basil|thyme|rosemary|parsley|cilantro|cinnamon|turmeric|nutmeg|curry powder|chil[il]i? (?:powder|flakes)|garlic powder|onion powder|black pepper|white pepper|cayenne|spices?|seasoning|herbs?|vanilla extract|vanilla essence|baking (?:powder|soda)|bay lea(?:f|ves))\b/.test(rest) || /^\s*pepper\b/.test(rest)) return SPICE
  const tries = [words(rest.replace(/\([^)]*\)/g, ' ').replace(/,.*$/, '')), clean, ...clean.map((_, i) => clean.slice(i + 1)), clean.slice(0, 1)]
  for (const t of tries) {
    if (!t.length || t.join('').length < 3) continue
    const hit = searchFoods(t.join(' '), { age: 99 }, own, 5).find((f) => { const have = new Set(words(`${f.name} ${ALSO[f.name] ?? ''}`).map(stemWord)); return t.every((w) => have.has(stemWord(w))) }) // whole words only, so "scales" is not scallops
    if (!hit || (t.length === 1 && clean.length > 1 && t[0] === clean[0] && stemWord(words(hit.name)[0]) !== stemWord(t[0]))) continue // "cherry pie filling" is not every cherry thing
    if (saysMore(clean, hit) || (t.length === 1 && clean.length > 1 && !knowFood(t[0]))) continue
    return rawOf(hit)
  }
  return undefined
}
export function readLine(text: string, own: Food[] = []): ReadLine {
  const food = matchFood(readAmount(text).rest, own)
  return food ? amountOf(text, food) : { text: text.trim(), grams: 0, unsure: true }
}
/** How much a line says of a food we already found. */
export function amountOf(text: string, food: Food): ReadLine & { food: Food } {
  const { n, unit, rest } = readAmount(text)
  // "1 (14 oz) can" and "2 cans (400 g each)" say the weight in brackets
  const inside = /\(?(\d+(?:\.\d+)?)[\s-]*(g|grams?|oz|ounces?|ml)\b/.exec(rest)
  const amount = n ?? 0
  if (unit && WEIGHT[unit]) return { text: text.trim(), food, grams: amount * WEIGHT[unit], unsure: false }
  if (inside && n !== undefined) return { text: text.trim(), food, grams: amount * Number(inside[1]) * WEIGHT[inside[2]], unsure: false }
  if (unit && VOLUME[unit]) return { text: text.trim(), food, grams: amount * VOLUME[unit] * cupOf(food), unsure: false }
  if (unit && /^(?:can|cans|tin|tins)$/.test(unit)) return { text: text.trim(), food, grams: amount * (food.cat === 'fish' ? 142 : food.cat === 'beans' ? 250 : 400), unsure: true }
  if (n !== undefined) return { text: text.trim(), food, grams: amount * oneOf(food), unsure: !/^\d|medium|large|breast|clove/.test(food.portion) || /cup|oz/.test(food.portion) }
  return { text: text.trim(), food, grams: /salt|to taste|pinch|dash/.test(text.toLowerCase()) ? 1 : food.grams, unsure: true }
}
/** Every ingredient line. Headings, steps and empty lines are left out. */
export function readRecipe(text: string, own: Food[] = []): ReadLine[] {
  return text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && l.length <= 90 && !/^(?:ingredients?|directions?|method|instructions?|steps?|serves|servings|for the .*):?\s*\d*$/i.test(l) && !/:$/.test(l)).slice(0, 40).map((l) => readLine(l, own))
}

// ---- sharing -------------------------------------------------------------------------------------------
const TAG = 'MR1.'
type Packed = [string, number] | [string, number, FoodCat, number, ...(number | null)[]]
/** Short enough for a QR code. Foods from our list travel as their id, others with their numbers. Nothing about the user is in it. */
export function shareCode(r: Recipe): string {
  const items: Packed[] = r.items.map((x) => (x.id && byId.has(x.id) ? [x.id.slice(1, 6), x.grams] : [x.name, x.grams, x.cat, (x.whole ? 1 : 0) + (x.goodFat ? 2 : 0), ...(['kcal', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sat', 'sodium'] as const).map((k) => (x.per[k] === undefined ? null : Math.round(x.per[k]! * 10) / 10))]))
  const bytes = new TextEncoder().encode(JSON.stringify([r.name, r.serves, items]))
  return TAG + btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export const shareText = (r: Recipe, amount: (g: number) => string): string =>
  `${r.name} (serves ${r.serves})\n${r.items.map((x) => `- ${amount(x.grams)} ${x.name}`).join('\n')}\n\nTo add it to Muscle App, open Eat, My recipes, Import, and paste this whole message.\n${shareCode(r)}`
const byNdb = new Map([...FOODS].reverse().map((f) => [f.id.slice(1, 6), f]))
/** Read a shared recipe. Anything that is not one of ours, or is damaged, is undefined. */
export function readShared(text: string, id: string): Recipe | undefined {
  const m = /MR1\.([A-Za-z0-9_-]+)/.exec(text)
  if (!m || m[1].length > 20000) return undefined
  try {
    const raw = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))) as [unknown, unknown, unknown]
    if (!Array.isArray(raw) || !Array.isArray(raw[2])) return undefined
    const items = (raw[2] as unknown[]).map((x) => {
      if (!Array.isArray(x)) return undefined
      if (x.length === 2) { const f = byNdb.get(String(x[0])); return f && itemFrom(f, Number(x[1])) }
      const [name, grams, cat, flags, kcal, protein, carbs, fat, fiber, sugar, sat, sodium] = x as never[]
      return { name, grams, cat, whole: !!(Number(flags) & 1), goodFat: !!(Number(flags) & 2), per: { kcal, protein, carbs, fat, fiber, sugar, sat, sodium } }
    })
    return cleanRecipe({ id, name: raw[0], serves: raw[1], items }, true)
  } catch { return undefined }
}

type Obj = Record<string, unknown>
const obj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const cleanItem = (v: unknown): RecipeItem | undefined => {
  if (!obj(v) || typeof v.name !== 'string' || !v.name.trim() || typeof v.grams !== 'number' || !(v.grams >= 0 && v.grams <= 50000)) return undefined
  const per = cleanNutri(v.per)
  return per && { name: v.name.slice(0, 80), grams: v.grams, per, cat: CATS.includes(v.cat as FoodCat) ? (v.cat as FoodCat) : 'meal', ...(v.whole === true ? { whole: true } : {}), ...(v.goodFat === true ? { goodFat: true } : {}), ...(typeof v.id === 'string' && byId.has(v.id) ? { id: v.id } : {}) }
}
/** `all`: a recipe with a broken line is refused, because its numbers would be wrong. */
export function cleanRecipe(v: unknown, all = false): Recipe | undefined {
  if (!obj(v) || typeof v.id !== 'string' || typeof v.name !== 'string' || !v.name.trim() || !Array.isArray(v.items)) return undefined
  const items = v.items.map(cleanItem), good = items.filter((x): x is RecipeItem => !!x).slice(0, 60)
  const serves = typeof v.serves === 'number' && v.serves >= 1 && v.serves <= 50 ? Math.round(v.serves) : 1
  return good.length && !(all && good.length < items.length) ? { id: v.id.slice(0, 40), name: v.name.slice(0, 60), serves, items: good } : undefined
}
