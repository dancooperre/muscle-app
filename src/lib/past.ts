import type { Meal } from '../data/library'
import type { Food } from '../data/foods'
import { eatFood, finder, mayHave } from './again'
import { safeFor } from './allergens'
import { biteOf } from './bites'
import { addEntry, dayOf, logMeal, type FoodEntry, type FoodState } from './food'
import { isLiquid } from './foods'
import { madeIds } from './madeshake'
import { mealFits, sizeOf } from './library'
import { matchFood } from './recipe'
import { SWEET } from './something'
import type { Profile, Units } from './types'

/**
 * "Eat it again" (Dan, December 25, 2026): Recent, Most common and All. Everything they ever put in is here, worked out
 * from the log of every day: foods, recipes, meals in their own words and snacks they typed. Shakes and drinks have their own place.
 */
export type PastKind = 'snack' | 'dessert' | 'meal'
export const PAST_KINDS: [PastKind, string][] = [['snack', 'Snacks'], ['dessert', 'Desserts'], ['meal', 'Meals and other food']]
export interface Past {
  key: string; name: string; kind: PastKind
  /** how many times they had it, and when they last did */
  times: number; at: number
  /** a food we know, so the amount can be picked again */
  food?: Food
  /** anything else is logged the way it was the last time */
  entry?: Omit<FoodEntry, 'id' | 'at'>
  /** the meal it was, such as lunch */
  slot?: string
}
const low = (s: string) => s.trim().toLowerCase()

/** Something in their own words. What they ate as a meal is one, and only a short name says what it is. */
function kindOf(name: string, slot?: string): PastKind {
  if (slot) return slot.includes('snack') ? 'snack' : 'meal'
  if (SWEET.test(name)) return 'dessert'
  const f = name.trim().split(/\s+/).length < 3 ? matchFood(low(name)) : undefined
  return f ? biteOf(f) : 'meal'
}
/** Everything they ate, the last one first. What they can not have is left out. */
export function pastFoods(f: FoodState, p: Profile, /** not there yet: recipes wait, because we can not check them for allergens */ dishes?: readonly Meal[]): Past[] {
  const find = finder(f), made = madeIds(f), dish = new Map((dishes ?? []).map((d) => [low(d.name), d]))
  // under 18 only the words are saved, so the food is found by its name
  const named = new Map(Object.keys(f.usual).flatMap((id) => { const x = find(id); return x ? [[low(x.name), x] as const] : [] }))
  const all = new Map<string, Past>()
  const put = (x: Past) => { const o = all.get(x.key), n = (o?.times ?? 0) + x.times; all.set(x.key, { ...(o && o.at > x.at ? o : x), times: n }) }
  const food = (x: Food, times: number, at: number) => { if (!isLiquid(x) && !made.has(x.id) && mayHave(x, p)) put({ key: `f:${x.id}`, name: x.name, kind: biteOf(x), times, at, food: x }) }
  const other = (name: string, at: number, entry: Past['entry'], slot?: string) => {
    const d = dish.get(low(name))
    if (d ? !mealFits(d, p) : !safeFor(name, p)) return
    const size = d && sizeOf(d)
    put({ key: `n:${low(name)}`, name, kind: d ? (size === 'snack' || size === 'dessert' ? size : 'meal') : kindOf(name, slot), times: 1, at, entry, slot })
  }
  for (const [date, day] of Object.entries(f.days)) {
    const noon = Date.parse(`${date}T12:00:00`)
    for (const { id: _, at, ...x } of day.log) {
      if (x.kind === 'shake' || x.kind === 'quick' || (x.kind === 'recipe' && !dishes)) continue
      const known = x.food ? find(x.food) : named.get(low(x.piece?.of ?? x.name))
      if (known) food(known, 1, at || noon)
      else if (x.kind !== 'drink') other(x.piece?.of ?? x.name, at || noon, x)
    }
    for (const [slot, { what, at, ...x }] of Object.entries(day.meals)) if (what) other(what, at || noon, { ...x, name: what, kind: 'food' }, slot)
  }
  // foods that were part of a meal, or whose day was cleared, are still something they put in
  for (const x of named.values()) food(x, 0, 0)
  return [...all.values()].sort((a, b) => b.at - a.at || a.name.localeCompare(b.name))
}

export const RECENT = 8, COMMON = 5
export const recent = (l: readonly Past[]): Past[] => l.filter((x) => x.times > 0).slice(0, RECENT)
/** What they had at least twice, the most often first, a few of each kind. */
export const common = (l: readonly Past[], kind: PastKind): Past[] => l.filter((x) => x.kind === kind && x.times > 1).sort((a, b) => b.times - a.times || b.at - a.at).slice(0, COMMON)
/** Every one from A to Z, or the ones with all the words they typed. */
export function everything(l: readonly Past[], q = ''): Past[] {
  const words = low(q).split(/\s+/).filter(Boolean)
  return l.filter((x) => words.every((w) => low(x.name).includes(w))).sort((a, b) => a.name.localeCompare(b.name))
}

/** Have it again. A meal takes its own place when that is still free today, so nothing counts twice. Under 18 only the words are kept. */
export function eatPast(f: FoodState, date: string, x: Past, p: Pick<Profile, 'age'>, units: Units, /** the meals of their day */ slots: readonly string[], now = Date.now()): FoodState {
  if (x.food) return eatFood(f, date, x.food, f.usual[x.food.id] ?? x.food.grams, p, units)
  if (!x.entry) return f
  const e = p.age < 18 ? { ...x.entry, kcal: 0, protein: 0, fiber: undefined, produce: undefined, ...(x.entry.piece ? { piece: { ...x.entry.piece, kcal: 0, protein: 0 } } : {}) } : x.entry
  const free = freeSlot(f, date, x, slots)
  return free ? logMeal(f, date, free, { kcal: e.kcal, protein: e.protein, ...(e.fiber !== undefined ? { fiber: e.fiber } : {}), ...(e.produce !== undefined ? { produce: e.produce } : {}), ...(e.powder ? { powder: e.powder } : {}), what: x.name }, now) : addEntry(f, date, e, now)
}
export const freeSlot = (f: FoodState, date: string, x: Past, slots: readonly string[]): string | undefined => (x.slot && slots.includes(x.slot) && !dayOf(f, date).meals[x.slot] ? x.slot : undefined)
