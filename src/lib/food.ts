import type { Amounts } from '../data/shakes'
import { cleanAmounts, totals, type Macros } from './shakes'
import { fmtAmount, type AmountUnit } from './units'
import type { Units } from './types'
import { INGREDIENTS } from '../data/shakes'

/** What someone ate on one day. Ticking meals is the default, logging is optional. */
export interface Eaten { kcal: number; protein: number; fiber?: number; /** servings of fruit and vegetables */ produce?: number }
export interface FoodEntry extends Eaten { id: string; name: string; kind: 'shake' | 'food' | 'drink' | 'quick' | 'recipe'; at: number }
export interface FoodDay { /** ticked meals, with what each one stood for at the time */ meals: Record<string, Eaten>; log: FoodEntry[] }
export interface ShopItem { id: string; name: string; amount?: number; unit?: AmountUnit; done?: boolean }
export interface FavShake { id: string; name: string; amounts: Amounts }
export interface FoodState {
  days: Record<string, FoodDay>
  /** the shake in the builder */
  shake?: { from: string; amounts: Amounts }
  favs: FavShake[]
  shopping: ShopItem[]
  /** they do not want to see any food numbers */
  hideNumbers?: boolean
}
export const EMPTY_FOOD: FoodState = { days: {}, favs: [], shopping: [] }
export const dayOf = (f: FoodState, date: string): FoodDay => f.days[date] ?? { meals: {}, log: [] }
const withDay = (f: FoodState, date: string, g: (d: FoodDay) => FoodDay): FoodState => ({ ...f, days: { ...f.days, [date]: g(dayOf(f, date)) } })

// ---- the meal checklist ----------------------------------------------------------------------
export interface Meal extends Required<Eaten> { id: string; name: string }
const NAMES: Record<number, string[]> = {
  1: ['Main meal'], 2: ['Lunch', 'Dinner'], 3: ['Breakfast', 'Lunch', 'Dinner'], 4: ['Breakfast', 'Lunch', 'Snack', 'Dinner'],
  5: ['Breakfast', 'Morning snack', 'Lunch', 'Afternoon snack', 'Dinner'], 6: ['Breakfast', 'Morning snack', 'Lunch', 'Afternoon snack', 'Dinner', 'Evening snack'],
}
export const fiberTarget = (kcal: number) => Math.min(38, Math.round((kcal * 14) / 1000))
export const PRODUCE_TARGET = 5
/** The day split over the meals. Snacks are half a meal, and the daily shake is taken off first. */
export function mealsFor(target: { kcal: number; protein: number }, shake: Pick<Macros, 'kcal' | 'protein'> | undefined, n = 3): Meal[] {
  const names = NAMES[Math.min(6, Math.max(1, Math.round(n)))]
  const w = names.map((x) => (/snack/i.test(x) ? 0.5 : 1)), sum = w.reduce((a, b) => a + b, 0)
  const kcal = Math.max(0, target.kcal - (shake?.kcal ?? 0)), protein = Math.max(0, target.protein - (shake?.protein ?? 0))
  return names.map((name, k) => ({
    id: name.toLowerCase().replace(/ /g, '-'), name,
    kcal: Math.round((kcal * w[k]) / sum / 10) * 10, protein: Math.round((protein * w[k]) / sum),
    fiber: (fiberTarget(target.kcal) * w[k]) / sum, produce: (PRODUCE_TARGET * w[k]) / sum,
  }))
}
export const toggleMeal = (f: FoodState, date: string, m: Meal): FoodState => withDay(f, date, (d) => {
  if (d.meals[m.id]) { const meals = { ...d.meals }; delete meals[m.id]; return { ...d, meals } }
  return { ...d, meals: { ...d.meals, [m.id]: { kcal: m.kcal, protein: m.protein, fiber: m.fiber, produce: m.produce } } }
})
export function eaten(d: FoodDay): Required<Eaten> {
  const t = { kcal: 0, protein: 0, fiber: 0, produce: 0 }
  for (const x of [...Object.values(d.meals), ...d.log]) { t.kcal += x.kcal; t.protein += x.protein; t.fiber += x.fiber ?? 0; t.produce += x.produce ?? 0 }
  return t
}

// ---- the log -----------------------------------------------------------------------------------
let last = 0
/** Unique even when two things are added in the same moment. */
export const newId = (now = Date.now()): string => { last = Math.max(now, last + 1); return last.toString(36) }
export const addEntry = (f: FoodState, date: string, e: Omit<FoodEntry, 'id' | 'at'>, now = Date.now()): FoodState => withDay(f, date, (d) => ({ ...d, log: [...d.log, { ...e, id: newId(now), at: now }] }))
export const removeEntry = (f: FoodState, date: string, id: string): FoodState => withDay(f, date, (d) => ({ ...d, log: d.log.filter((x) => x.id !== id) }))
export function shakeEntry(name: string, a: Amounts, servings = 1): Omit<FoodEntry, 'id' | 'at'> {
  const t = totals(a)
  return { name: servings > 1 ? `${name} × ${servings}` : name, kind: 'shake', kcal: Math.round(t.kcal * servings), protein: Math.round(t.protein * servings), fiber: t.fiber * servings, produce: t.fruit * servings }
}

// ---- shopping list -------------------------------------------------------------------------------
export function addShopping(f: FoodState, items: Omit<ShopItem, 'id' | 'done'>[]): FoodState {
  const list = [...f.shopping]
  for (const it of items) {
    const name = it.name.trim().slice(0, 60)
    if (!name) continue
    const k = list.findIndex((x) => !x.done && x.name.toLowerCase() === name.toLowerCase() && x.unit === it.unit)
    if (k < 0) list.push({ ...it, name, id: newId() })
    else if (it.amount) list[k] = { ...list[k], amount: (list[k].amount ?? 0) + it.amount }
  }
  return { ...f, shopping: list.slice(-200) }
}
/** Everything a shake needs for a number of days. */
export const shakeShopping = (a: Amounts, days: number): Omit<ShopItem, 'id' | 'done'>[] =>
  Object.entries(a).filter(([id, n]) => INGREDIENTS[id] && n > 0).map(([id, n]) => ({ name: INGREDIENTS[id].name, amount: n * days, unit: INGREDIENTS[id].unit }))
/** Whole things to buy: 3.5 bananas is 4. */
export const shopText = (x: ShopItem, u: Units): string | undefined => (x.amount && x.unit ? fmtAmount(x.unit === 'piece' ? Math.ceil(x.amount) : x.amount, x.unit, u) : undefined)

// ---- saved data ------------------------------------------------------------------------------------
type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const n = (v: unknown, max: number): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : undefined)
const text = (v: unknown, max = 80): string | undefined => (typeof v === 'string' && v.trim() ? v.slice(0, max) : undefined)
const rows = <T>(v: unknown, max: number, f: (x: Obj) => T | undefined): T[] => (Array.isArray(v) ? v.filter(isObj).flatMap((x) => f(x) ?? []).slice(-max) : [])
const cleanEaten = (x: Obj): Eaten | undefined => {
  const kcal = n(x.kcal, 20000), protein = n(x.protein, 2000)
  return kcal === undefined || protein === undefined ? undefined : { kcal, protein, ...(n(x.fiber, 1000) !== undefined ? { fiber: x.fiber as number } : {}), ...(n(x.produce, 100) !== undefined ? { produce: x.produce as number } : {}) }
}
const KINDS = ['shake', 'food', 'drink', 'quick', 'recipe'] as const
const UNITS = ['ml', 'g', 'tbsp', 'tsp', 'scoop', 'piece']
/** Keep every valid day and drop only what would break the screen. */
export function cleanFood(v: unknown): FoodState {
  if (!isObj(v)) return EMPTY_FOOD
  const days: FoodState['days'] = {}
  for (const [k, d] of Object.entries(isObj(v.days) ? v.days : {})) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !isObj(d)) continue
    days[k] = {
      meals: Object.fromEntries(Object.entries(isObj(d.meals) ? d.meals : {}).flatMap(([id, m]) => { const e = isObj(m) ? cleanEaten(m) : undefined; return e ? [[id.slice(0, 40), e]] : [] })),
      log: rows(d.log, 200, (x) => { const e = cleanEaten(x), name = text(x.name), id = text(x.id, 40); return e && name && id && KINDS.includes(x.kind as never) ? { ...e, id, name, kind: x.kind as FoodEntry['kind'], at: n(x.at, 1e14) ?? 0 } : undefined }),
    }
  }
  const sh = isObj(v.shake) && typeof v.shake.from === 'string' ? { from: v.shake.from, amounts: cleanAmounts(v.shake.amounts) } : undefined
  return {
    days, ...(v.hideNumbers === true ? { hideNumbers: true } : {}), ...(sh && Object.keys(sh.amounts).length ? { shake: sh } : {}),
    favs: rows(v.favs, 50, (x) => { const id = text(x.id, 40), name = text(x.name, 40), amounts = cleanAmounts(x.amounts); return id && name && Object.keys(amounts).length ? { id, name, amounts } : undefined }),
    shopping: rows(v.shopping, 200, (x) => { const id = text(x.id, 40), name = text(x.name, 60); return id && name ? { id, name, ...(n(x.amount, 1e6) !== undefined && UNITS.includes(x.unit as string) ? { amount: x.amount as number, unit: x.unit as AmountUnit } : {}), ...(x.done === true ? { done: true } : {}) } : undefined }),
  }
}
