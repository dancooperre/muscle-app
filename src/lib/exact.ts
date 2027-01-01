import type { Food } from '../data/foods'
import { servingOf } from './serving'
import { BASE, INGREDIENT_LIST, OWN, type Exact, type Ingredient } from '../data/shakes'
import { perMeasure } from './measure'
import { isPowderFood } from './powder'
import type { FoodState } from './food'
import { stemWord, words } from './foods'

/**
 * Their own peanut butter, honey or powder: the numbers from its label take the place of ours, in every shake.
 * The ingredient stays the same one, so recipes, swaps and age rules keep working.
 */
const r = (n: number) => Math.round(n * 1e5) / 1e5
/** Grams in one unit of the ingredient. A scoop is one serving on the label, when that can be a scoop. */
export function gramsPer(x: Ingredient, f: Food): number | undefined {
  if (x.unit === 'ml') return 1 // drinks are labelled per 100 ml
  // "2 scoops (62 g)": one scoop is half of it
  const scoops = /^(\d+(?:\.\d+)?) scoops?\b/i.exec(f.portion)
  if (x.unit === 'scoop' && scoops && Number(scoops[1]) > 0 && f.grams / Number(scoops[1]) >= 5) return f.grams / Number(scoops[1])
  if (x.unit === 'scoop') return f.grams >= 10 && f.grams <= 80 ? f.grams : x.each
  return x.unit === 'piece' ? x.each : perMeasure({ ...x }, 'g') ? 1 / perMeasure({ ...x }, 'g')! : undefined
}
export function exactFor(id: string, f: Food): Exact | undefined {
  const x = BASE[id], g = x && gramsPer(x, f)
  if (!x || !g || f.per.kcal === undefined || f.per.protein === undefined) return undefined
  const serve = servingOf(f)
  const v = (n: number | undefined) => r(((n ?? 0) * g) / 100)
  return { name: f.name.slice(0, 80), food: f.id, kcal: v(f.per.kcal), protein: v(f.per.protein), carbs: v(f.per.carbs), fat: v(f.per.fat), fiber: v(f.per.fiber), ...(x.unit === 'scoop' ? { each: g } : {}), ...(serve ? { serve } : {}), ...(f.has?.length ? { has: f.has } : {}) }
}
export function setProduct(f: FoodState, id: string, food: Food): FoodState {
  const e = exactFor(id, food)
  return e ? { ...f, exact: { ...f.exact, [id]: e } } : f
}
export const dropExact = (f: FoodState, id: string): FoodState => ({ ...f, exact: Object.fromEntries(Object.entries(f.exact).filter(([k]) => k !== id)) })

/** Which of our ingredients a product most likely is. Flavours and brands do not matter, the food itself does. */
export function guessIngredient(f: Food): string | undefined {
  const t = new Set(words(f.name).map(stemWord)), has = (...w: string[]) => w.every((y) => t.has(stemWord(y)))
  if (/\bwhey\b|protein powder/i.test(f.name)) return 'whey'
  if (/\bcasein\b/i.test(f.name)) return 'casein'
  if (/\bpea\b.*protein/i.test(f.name)) return 'pea-protein'
  if (/greek|skyr/i.test(f.name) && /yog|skyr/i.test(f.name) && !/soy|almond|coconut/i.test(f.name)) return 'greek-yogurt'
  let best: { id: string; n: number } | undefined
  for (const x of INGREDIENT_LIST) {
    if (x.unit === 'piece' || x.id === 'creatine') continue
    for (const w of [x.name.replace(/\(.*\)|,.*$|ground/gi, ''), ...x.words]) {
      const k = words(w)
      if (k.length && has(...k) && !/^(?:dairy|nuts|seeds|milk|oil|greens|syrup|rice|soy|soya|chocolate|sunflower|almond|almonds|peanut|peanuts|olive|hemp)$/i.test(w) && (!best || k.length > best.n)) best = { id: x.id, n: k.length }
    }
  }
  return best?.id ?? (/\bmilk\b/i.test(f.name) && f.milky ? (f.per.fat >= 2.7 ? 'whole-milk' : 'semi-milk') : undefined)
}
/** What it can be used for, best guess first. Only things we know the weight of. A powder only takes the place of a powder, or its scoops would not count. */
export const canReplace = (f: Food): Ingredient[] => { const g = guessIngredient(f), tub = isPowderFood(f), l = INGREDIENT_LIST.filter((x) => x.unit !== 'piece' && x.id !== 'creatine' && (!tub || !!x.powder) && !!exactFor(x.id, f)); return g ? [...l.filter((x) => x.id === g), ...l.filter((x) => x.id !== g)] : l }

export function cleanExact(v: unknown): Record<string, Exact> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return {}
  const n = (x: unknown, max: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= max
  return Object.fromEntries(Object.entries(v as Record<string, Record<string, unknown>>).flatMap(([id, x]) => (BASE[id] && !id.startsWith(OWN) && x && typeof x.name === 'string' && typeof x.food === 'string' && n(x.kcal, 900) && n(x.protein, 100) && n(x.carbs, 100) && n(x.fat, 100) && n(x.fiber, 100)
    ? [[id, { name: x.name.slice(0, 80), food: x.food.slice(0, 60), kcal: x.kcal, protein: x.protein, carbs: x.carbs, fat: x.fat, fiber: x.fiber, ...(n(x.each, 200) && x.each > 0 ? { each: x.each } : {}), ...(n(x.serve, 2000) && x.serve > 0 ? { serve: x.serve } : {}), ...(Array.isArray(x.has) ? { has: x.has.filter((y): y is string => typeof y === 'string').slice(0, 40) } : {}) } satisfies Exact]] : [])))
}

