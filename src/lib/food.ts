import type { Amounts } from '../data/shakes'
import { cleanAmounts, powderIn, totals, type Macros } from './shakes'
import { fmtAmount, type AmountUnit } from './units'
import type { Units } from './types'
import { INGREDIENTS, registerExact, registerOwnIngredients, type Exact, type Ingredient } from '../data/shakes'
import { TIMES } from './myshakes'
import { MEASURES, type Measure } from './measure'
import { cleanIngredient, MAX_OWN } from './ownfood'
import type { Food } from '../data/foods'
import { cleanExact, exactFor } from './exact'
import { cleanUserFood } from './foods'
import type { Idea } from './library'
import { cleanRecipe, type Recipe } from './recipe'
import { cleanMenu, type Menu } from './menu'
import { cleanFamily, type Family } from './family'
import { cleanHave, type Have } from './makemeal'
import { cleanKroger, type KrogerState } from './kroger'
import { cleanMoney, type Money, type OwnPrices } from './prices'

/** What someone ate on one day. Ticking meals is the default, logging is optional. */
export interface Eaten { kcal: number; protein: number; /** scoops of protein powder in it, of any brand */ powder?: true | number; fiber?: number; /** servings of fruit and vegetables */ produce?: number; /** when a meal was ticked */ at?: number; /** what it was, when they logged the meal instead of ticking it */ what?: string }
export interface FoodEntry extends Eaten { id: string; name: string; kind: 'shake' | 'food' | 'drink' | 'quick' | 'recipe'; at: number; /** which food, and how many grams, so it can be logged again */ food?: string; grams?: number; /** how many pieces of what, with the numbers for one, so the amount can be changed later */ piece?: { of: string; one: string; n: number; kcal: number; protein: number }
  /** toppings and what else was in it. Then `base` is the food by itself, and the numbers above are everything together */ adds?: FoodAdd[]; base?: Nums; /** they made it themselves: only what they added counts */ own?: true }
export interface Nums { kcal: number; protein: number; fiber: number; produce: number }
export interface FoodAdd extends Nums { powder?: number; name: string; food?: string; grams?: number }
export interface FoodDay { /** ticked meals, with what each one stood for at the time */ meals: Record<string, Eaten>; log: FoodEntry[] }
export interface ShopItem { id: string; name: string; amount?: number; unit?: AmountUnit; done?: boolean; /** comes from the meal plan and changes with it */ plan?: true; /** they took it off, so the meal plan does not put it back */ gone?: true; /** they changed how much, so the meal plan keeps that */ set?: true }
/** A shake with a name. `last` holds what they really put in the last times, the newest first. */
export interface FavShake { id: string; name: string; amounts: Amounts; last?: Amounts[] }
export interface FoodState {
  days: Record<string, FoodDay>
  /** the shake they are still making in the builder. `from` is the one they are changing, or empty for a new one. */
  draft?: { from: string; amounts: Amounts; at: string }
  /** today's shake */
  shake?: { from: string; amounts: Amounts; /** the day they changed it */ at?: string }
  /** the id of their default shake: every new day starts with it */
  main?: string
  favs: FavShake[]
  shopping: ShopItem[]
  /** foods they typed in or scanned, kept apart from our own list */
  products: Food[]
  recipes: Recipe[]
  /** what they have at home, for "Make a meal from what I have" (src/lib/makemeal.ts) */
  have?: Have[]
  /** library meals and shakes with a star, and the ones they do not want to see */
  likes: string[]
  hidden: string[]
  /** food they made themselves, in their own words */
  ideas: Idea[]
  /** shake ingredients they typed in under "Other" */
  mine: Ingredient[]
  /** products whose label numbers replace ours, by ingredient */
  exact: Record<string, Exact>
  /** how they like to measure each shake ingredient */
  measures: Record<string, Measure>
  /** the portion they used last time, in grams */
  usual: Record<string, number>
  /** food put on a day ahead of time */
  planned: Record<string, FoodEntry[]>
  /** the meal plan of the week */
  menu?: Menu
  /** ingredients they always have at home: the meal plan never puts them on the list */
  pantry?: string[]
  /** the store they order from, and what they bought the last time */
  store?: string
  /** their Kroger store and what they took there. Never the Kroger key. */
  kroger?: KrogerState
  bought?: Omit<ShopItem, 'id' | 'done' | 'plan' | 'gone' | 'set'>[]
  /** how many times in a row they said that nothing else was on it, by food */
  plain?: Record<string, number>
  /** what their own store asks, by ingredient */
  prices?: OwnPrices
  /** the prices they typed for other stores (src/lib/homestore.ts) */
  pricesBy?: Record<string, OwnPrices>
  /** dollars a week they want to spend on food */
  limit?: number
  /** the people they cook for */
  family?: Family
  /** how money for food is this month */
  money?: Money
  /** the foods being compared */
  compare: string[]
  /** when a note was answered or closed, so it is not asked again too soon */
  seen: Record<string, string>
  /** only the protein goal counts, up to and including this date */
  easyUntil?: string
  /** a low day spread over the next days */
  extra?: { from: string; days: number; kcal: number }
  tipsOff?: boolean
  /** they do not want to see any food numbers */
  hideNumbers?: boolean
}
export const EMPTY_FOOD: FoodState = { days: {}, favs: [], shopping: [], products: [], recipes: [], mine: [], exact: {}, likes: [], hidden: [], ideas: [], measures: {}, usual: {}, planned: {}, compare: [], seen: {} }
export const dayOf = (f: FoodState, date: string): FoodDay => f.days[date] ?? { meals: {}, log: [] }
const withDay = (f: FoodState, date: string, g: (d: FoodDay) => FoodDay): FoodState => ({ ...f, days: { ...f.days, [date]: g(dayOf(f, date)) } })

/** Scoops in one thing on the day, with what was on it. When they made it themselves, only what they added counts. */
export const scoopsAt = (x: Pick<FoodEntry, 'powder' | 'adds' | 'own'>): number => (x.own && x.adds?.length ? 0 : Number(x.powder ?? 0)) + (x.adds ?? []).reduce((n, a) => n + (a.powder ?? 0), 0)
/** Scoops of protein powder they had this day: shakes, scans, meals and add-ons. Older logs only say that there was some, which was one scoop. */
export const hadPowder = (f: FoodState, date: string): number => { const d = dayOf(f, date); return [...Object.values(d.meals), ...d.log].reduce((n, x) => n + scoopsAt(x), 0) }

// ---- the meal checklist ----------------------------------------------------------------------
export interface Meal extends Required<Omit<Eaten, 'at' | 'what' | 'powder'>> { id: string; name: string }
const NAMES: Record<number, string[]> = {
  1: ['Main meal'], 2: ['Lunch', 'Dinner'], 3: ['Breakfast', 'Lunch', 'Dinner'], 4: ['Breakfast', 'Lunch', 'Snack', 'Dinner'],
  5: ['Breakfast', 'Morning snack', 'Lunch', 'Afternoon snack', 'Dinner'], 6: ['Breakfast', 'Morning snack', 'Lunch', 'Afternoon snack', 'Dinner', 'Evening snack'],
}
export const mealNames = (n = 3): string[] => NAMES[Math.min(6, Math.max(1, Math.round(n)))]
export const mealId = (name: string): string => name.toLowerCase().replace(/ /g, '-')
export const fiberTarget = (kcal: number) => Math.min(38, Math.round((kcal * 14) / 1000))
export const PRODUCE_TARGET = 5
/** The day split over the meals. Snacks are half a meal, and the daily shake is taken off first. */
export function mealsFor(target: { kcal: number; protein: number }, shake: Pick<Macros, 'kcal' | 'protein'> | undefined, n = 3): Meal[] {
  const names = mealNames(n)
  const w = names.map((x) => (/snack/i.test(x) ? 0.5 : 1)), sum = w.reduce((a, b) => a + b, 0)
  const kcal = Math.max(0, target.kcal - (shake?.kcal ?? 0)), protein = Math.max(0, target.protein - (shake?.protein ?? 0))
  return names.map((name, k) => ({
    id: mealId(name), name,
    kcal: Math.round((kcal * w[k]) / sum / 10) * 10, protein: Math.round((protein * w[k]) / sum),
    fiber: (fiberTarget(target.kcal) * w[k]) / sum, produce: (PRODUCE_TARGET * w[k]) / sum,
  }))
}
export const toggleMeal = (f: FoodState, date: string, m: Meal, now?: number): FoodState => withDay(f, date, (d) => {
  if (d.meals[m.id]) { const meals = { ...d.meals }; delete meals[m.id]; return { ...d, meals } }
  return { ...d, meals: { ...d.meals, [m.id]: { kcal: m.kcal, protein: m.protein, fiber: m.fiber, produce: m.produce, ...(now ? { at: now } : {}) } } }
})
/** A meal they logged themselves. In a slot it takes the place of our estimate for that meal, so nothing counts twice. Without one it is extra food. */
export const logMeal = (f: FoodState, date: string, slot: string | undefined, e: Omit<Eaten, 'at' | 'what'> & { what: string }, at: number): FoodState => withDay(f, date, (d) => {
  if (slot) return { ...d, meals: { ...d.meals, [slot]: { ...e, at } } }
  const { what, ...n } = e
  return { ...d, log: [...d.log, { ...n, name: what, kind: 'food', id: newId(), at }] }
})
export type Had = Required<Omit<Eaten, 'at' | 'what' | 'powder'>>
export function eaten(d: FoodDay): Had {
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
  return { name: servings > 1 ? `${name} × ${servings}` : name, kind: 'shake', kcal: Math.round(t.kcal * servings), protein: Math.round(t.protein * servings), fiber: t.fiber * servings, produce: t.fruit * servings, ...(powderIn(a) > 0 ? { powder: powderIn(a) * servings } : {}) }
}

/** Log it and remember the portion for next time. */
export function logFood(f: FoodState, date: string, e: Omit<FoodEntry, 'id' | 'at'>, now = Date.now()): FoodState {
  const g = addEntry(f, date, e, now)
  return e.food && e.grams ? remember(g, e.food, e.grams) : g
}
/** The portion for next time. The food they had last goes to the end, so the order says what they eat now. */
export function remember(f: FoodState, id: string, grams: number): FoodState {
  const { [id]: _, ...rest } = f.usual
  return { ...f, usual: { ...rest, [id]: grams } }
}
/** Put food on a day ahead. What it needs goes on the shopping list. */
export function planFood(f: FoodState, dates: string[], e: Omit<FoodEntry, 'id' | 'at'>, shop: Omit<ShopItem, 'id' | 'done'>[] = []): FoodState {
  let g = f
  for (const d of dates) g = addShopping({ ...g, planned: { ...g.planned, [d]: [...(g.planned[d] ?? []), { ...e, id: newId(), at: 0 }] } }, shop)
  return g
}
export const unplan = (f: FoodState, date: string, id: string): FoodState => {
  const planned = { ...f.planned, [date]: (f.planned[date] ?? []).filter((x) => x.id !== id) }
  if (!planned[date].length) delete planned[date]
  return { ...f, planned }
}
/** Tap a planned food to log it. */
export function eatPlanned(f: FoodState, date: string, id: string, now = Date.now()): FoodState {
  const x = f.planned[date]?.find((y) => y.id === id)
  return x ? { ...unplan(f, date, id), days: withDay(f, date, (d) => ({ ...d, log: [...d.log, { ...x, at: now }] })).days } : f
}
const MOST = 400
/** When the list is full, what was only looked at goes first, never something they eat. */
const fit = (l: Food[], usual: Record<string, number>): Food[] => {
  if (l.length <= MOST) return l
  const k = l.findLastIndex((x, i) => i > 0 && !usual[x.id])
  return k < 0 ? l.slice(0, MOST) : l.filter((_, i) => i !== k)
}
/** Newest first. The same barcode or id is replaced, not doubled. */
export const saveProduct = (f: FoodState, x: Food): FoodState => ({
  ...f, products: fit([x, ...f.products.filter((y) => y.id !== x.id)], f.usual),
  // corrected numbers also reach the shakes it is used in
  exact: Object.fromEntries(Object.entries(f.exact).map(([id, e]) => [id, e.food === x.id ? exactFor(id, x) ?? e : e])),
})

/** Keep something they typed in. The same name is replaced, not doubled. */
export const saveOwn = (f: FoodState, x: Ingredient): FoodState => ({ ...f, mine: [x, ...f.mine.filter((y) => y.id !== x.id)].slice(0, MAX_OWN) })
/** Take it out of the list, the shake and the favorites. */
export function dropOwn(f: FoodState, id: string): FoodState {
  const cut = (a: Amounts): Amounts => Object.fromEntries(Object.entries(a).filter(([k]) => k !== id))
  return { ...f, mine: f.mine.filter((x) => x.id !== id), favs: f.favs.map((x) => ({ ...x, amounts: cut(x.amounts), ...(x.last ? { last: x.last.map(cut) } : {}) })), ...(f.shake ? { shake: { ...f.shake, amounts: cut(f.shake.amounts) } } : {}), ...(f.draft ? { draft: { ...f.draft, amounts: cut(f.draft.amounts) } } : {}) }
}

const flip = (l: string[], id: string) => (l.includes(id) ? l.filter((x) => x !== id) : [id, ...l])
export const toggleLike = (f: FoodState, id: string): FoodState => ({ ...f, likes: flip(f.likes, id), hidden: f.hidden.filter((x) => x !== id) })
export const toggleHidden = (f: FoodState, id: string): FoodState => ({ ...f, hidden: flip(f.hidden, id), likes: f.likes.filter((x) => x !== id) })

// ---- shopping list -------------------------------------------------------------------------------
export function addShopping(f: FoodState, items: Omit<ShopItem, 'id' | 'done'>[]): FoodState {
  const list = [...f.shopping]
  for (const it of items) {
    const name = it.name.trim().slice(0, 60)
    if (!name) continue
    const k = list.findIndex((x) => !x.done && !x.plan && x.name.toLowerCase() === name.toLowerCase() && x.unit === it.unit)
    if (k < 0) list.push({ ...it, name, id: newId() })
    else if (it.amount) list[k] = { ...list[k], amount: (list[k].amount ?? 0) + it.amount }
  }
  return { ...f, shopping: list.slice(-300) }
}
/** Everything a shake needs for a number of days. */
export const shakeShopping = (a: Amounts, days: number): Omit<ShopItem, 'id' | 'done'>[] =>
  Object.entries(a).filter(([id, n]) => INGREDIENTS[id] && n > 0).map(([id, n]) => ({ name: INGREDIENTS[id].name, amount: n * days, unit: INGREDIENTS[id].unit }))
/** Whole things to buy: 3.5 bananas is 4. */
export const shopText = (x: ShopItem, u: Units): string | undefined => (x.amount && x.unit ? fmtAmount(x.unit === 'piece' ? Math.ceil(x.amount) : x.amount, x.unit, u) : undefined)

/** The list as plain text, for a message. Nothing about the person is in it. */
export function listText(buy: readonly ShopItem[], home: readonly ShopItem[], u: Units): string {
  const line = (x: ShopItem) => { const n = shopText(x, u); return `- ${x.name}${n ? `, ${n}` : ''}` }
  return [...(buy.length ? ['Shopping list', ...buy.map(line)] : []), ...(home.length ? [...(buy.length ? [''] : []), 'Check if we have these at home', ...home.map(line)] : [])].join('\n')
}

// ---- saved data ------------------------------------------------------------------------------------
type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const n = (v: unknown, max: number): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : undefined)
const text = (v: unknown, max = 80): string | undefined => (typeof v === 'string' && v.trim() ? v.slice(0, max) : undefined)
const rows = <T>(v: unknown, max: number, f: (x: Obj) => T | undefined): T[] => (Array.isArray(v) ? v.filter(isObj).flatMap((x) => f(x) ?? []).slice(-max) : [])
const map = <T>(v: unknown, f: (x: unknown, k: string) => T | undefined): Record<string, T> => Object.fromEntries(Object.entries(isObj(v) ? v : {}).flatMap(([k, x]) => { const y = f(x, k); return y === undefined || k === '__proto__' ? [] : [[k.slice(0, 80), y]] }))
const ids = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length <= 20))].slice(0, 400) : [])
const DATE = /^\d{4}-\d{2}-\d{2}$/
const day = (v: unknown): string | undefined => (typeof v === 'string' && DATE.test(v) ? v : undefined)
const cleanEaten = (x: Obj): Eaten | undefined => {
  const kcal = n(x.kcal, 20000), protein = n(x.protein, 2000)
  return kcal === undefined || protein === undefined ? undefined : { kcal, protein, ...(n(x.fiber, 1000) !== undefined ? { fiber: x.fiber as number } : {}), ...(n(x.produce, 100) !== undefined ? { produce: x.produce as number } : {}), ...(x.powder === true || n(x.powder, 100) ? { powder: x.powder as true | number } : {}), ...(n(x.at, 1e14) ? { at: x.at as number } : {}), ...(text(x.what, 200) ? { what: text(x.what, 200) } : {}) }
}
const KINDS = ['shake', 'food', 'drink', 'quick', 'recipe'] as const
const UNITS = ['ml', 'g', 'tbsp', 'tsp', 'scoop', 'piece']
const cleanPiece = (v: unknown): FoodEntry['piece'] => {
  if (!isObj(v)) return undefined
  const of = text(v.of), one = text(v.one, 40), many = n(v.n, 10000), kcal = n(v.kcal, 20000), protein = n(v.protein, 2000)
  return of && one && many && kcal !== undefined && protein !== undefined ? { of, one, n: many, kcal, protein } : undefined
}
const cleanNums = (x: Obj): Nums | undefined => { const e = cleanEaten(x); return e && { kcal: e.kcal, protein: e.protein, fiber: e.fiber ?? 0, produce: e.produce ?? 0 } }
const cleanAdds = (x: Obj): Pick<FoodEntry, 'adds' | 'base' | 'own'> => {
  const base = isObj(x.base) ? cleanNums(x.base) : undefined
  if (!base) return {}
  return { base, adds: rows(x.adds, 40, (a) => { const e = cleanNums(a), name = text(a.name); return e && name ? { ...e, name, ...(n(a.powder, 100) ? { powder: a.powder as number } : {}), ...(text(a.food) ? { food: a.food as string } : {}), ...(n(a.grams, 10000) ? { grams: a.grams as number } : {}) } : undefined }), ...(x.own === true ? { own: true as const } : {}) }
}
const cleanEntry = (x: Obj): FoodEntry | undefined => {
  const e = cleanEaten(x), name = text(x.name), id = text(x.id, 40)
  return e && name && id && KINDS.includes(x.kind as never) ? { ...e, id, name, kind: x.kind as FoodEntry['kind'], at: n(x.at, 1e14) ?? 0, ...(text(x.food) ? { food: x.food as string } : {}), ...(n(x.grams, 10000) ? { grams: x.grams as number } : {}), ...(cleanPiece(x.piece) ? { piece: cleanPiece(x.piece) } : {}), ...cleanAdds(x) } : undefined
}
/** Keep every valid day and drop only what would break the screen. */
export function cleanFood(v: unknown): FoodState {
  if (!isObj(v)) return EMPTY_FOOD
  const days: FoodState['days'] = {}
  for (const [k, d] of Object.entries(isObj(v.days) ? v.days : {})) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !isObj(d)) continue
    days[k] = {
      meals: Object.fromEntries(Object.entries(isObj(d.meals) ? d.meals : {}).flatMap(([id, m]) => { const e = isObj(m) ? cleanEaten(m) : undefined; return e ? [[id.slice(0, 40), e]] : [] })),
      log: rows(d.log, 200, cleanEntry),
    }
  }
  // known before the amounts are read, or their own ingredients would be dropped
  const mine = rows(v.mine, MAX_OWN, cleanIngredient)
  registerOwnIngredients(mine)
  const exact = cleanExact(v.exact)
  registerExact(exact)
  const sh = isObj(v.shake) && typeof v.shake.from === 'string' ? { from: v.shake.from, amounts: cleanAmounts(v.shake.amounts), ...(day(v.shake.at) ? { at: v.shake.at as string } : {}) } : undefined
  const dr = isObj(v.draft) && typeof v.draft.from === 'string' && day(v.draft.at) ? { from: v.draft.from.slice(0, 40), amounts: cleanAmounts(v.draft.amounts), at: v.draft.at as string } : undefined
  const family = cleanFamily(v.family), menu = cleanMenu(v.menu), ex = isObj(v.extra) ? v.extra : {}, from = day(ex.from), exDays = n(ex.days, 14), exKcal = n(ex.kcal, 250)
  return {
    likes: ids(v.likes), hidden: ids(v.hidden), ideas: rows(v.ideas, 50, (x) => { const id = text(x.id, 40), t = text(x.text, 200); return id && t ? { id, text: t, at: n(x.at, 1e14) ?? 0 } : undefined }),
    mine, exact, products: rows(v.products, 400, cleanUserFood), recipes: rows(v.recipes, 200, cleanRecipe), measures: map(v.measures, (x) => MEASURES.find((m) => m === x)), usual: map(v.usual, (x) => n(x, 10000) || undefined), seen: map(v.seen, day),
    planned: map(v.planned, (x, k) => { const l = day(k) ? rows(x, 50, cleanEntry) : []; return l.length ? l : undefined }), compare: Array.isArray(v.compare) ? v.compare.filter((x): x is string => typeof x === 'string').slice(0, 3) : [],
    ...(day(v.easyUntil) ? { easyUntil: v.easyUntil as string } : {}), ...(from && exDays && exKcal ? { extra: { from, days: exDays, kcal: exKcal } } : {}), ...(v.tipsOff === true ? { tipsOff: true } : {}),
    ...(menu ? { menu } : {}), ...cleanMoney(v), ...(isObj(v.pricesBy) ? { pricesBy: map(v.pricesBy, (x) => cleanMoney({ prices: x }).prices) } : {}), ...(family ? { family } : {}),
    days, ...(v.hideNumbers === true ? { hideNumbers: true } : {}), ...(sh && Object.keys(sh.amounts).length ? { shake: sh } : {}), ...(dr && Object.keys(dr.amounts).length ? { draft: dr } : {}),
    ...(cleanHave(v.have) ? { have: cleanHave(v.have) } : {}),
    ...(Array.isArray(v.pantry) && v.pantry.length ? { pantry: v.pantry.flatMap((x) => text(x, 60) ?? []).slice(-200) } : {}), ...(text(v.store, 43) ? { store: text(v.store, 43) } : {}), ...(cleanKroger(v.kroger) ? { kroger: cleanKroger(v.kroger) } : {}),
    ...(Array.isArray(v.bought) && v.bought.length ? { bought: v.bought.filter(isObj).flatMap((x) => { const name = text(x.name, 60); return name ? [{ name, ...(n(x.amount, 1e6) !== undefined && UNITS.includes(x.unit as string) ? { amount: x.amount as number, unit: x.unit as AmountUnit } : {}) }] : [] }).slice(0, 300) } : {}),
    ...(isObj(v.plain) ? { plain: map(v.plain, (x) => n(x, 99)) } : {}),
    ...(text(v.main, 40) ? { main: text(v.main, 40)! } : {}),
    favs: rows(v.favs, 500, (x) => { const id = text(x.id, 40), name = text(x.name, 40), amounts = cleanAmounts(x.amounts), last = Array.isArray(x.last) ? x.last.map(cleanAmounts).filter((y) => Object.keys(y).length).slice(0, TIMES) : []; return id && name && Object.keys(amounts).length ? { id, name, amounts, ...(last.length ? { last } : {}) } : undefined }),
    shopping: rows(v.shopping, 300, (x) => { const id = text(x.id, 40), name = text(x.name, 60); return id && name ? { id, name, ...(n(x.amount, 1e6) !== undefined && UNITS.includes(x.unit as string) ? { amount: x.amount as number, unit: x.unit as AmountUnit } : {}), ...(x.done === true ? { done: true } : {}), ...(x.plan === true ? { plan: true as const, ...(x.gone === true ? { gone: true as const } : {}), ...(x.set === true ? { set: true as const } : {}) } : {}) } : undefined }),
  }
}

// ---- changing the shopping list ------------------------------------------------------------------------
const row = (f: FoodState, id: string, g: (x: ShopItem) => ShopItem[]): FoodState => ({ ...f, shopping: f.shopping.flatMap((x) => (x.id === id ? g(x) : [x])) })
/** Off the list. Something of the meal plan is remembered as gone, so it does not come back. */
export const takeOff = (f: FoodState, id: string): FoodState => row(f, id, (x) => (x.plan ? [{ ...x, gone: true }] : []))
/** The list as it was, for Undo. What they changed since then is not touched. */
export const putBack = (f: FoodState, was: readonly ShopItem[]): FoodState => { const ids = new Set(f.shopping.map((x) => x.id)); return { ...f, shopping: [...f.shopping.map((x) => was.find((y) => y.id === x.id) ?? x), ...was.filter((x) => !ids.has(x.id))].slice(-300) } }
/** One step more or less: whole pieces and spoons, or a quarter of what is there now. */
export function stepShop(x: ShopItem, up: boolean): number {
  const n = x.amount ?? 1, by = !x.unit || !['g', 'ml'].includes(x.unit) ? 1 : n >= 400 ? 100 : n >= 100 ? 50 : 10
  return Math.max(by, Math.round((up ? n + by : n - by) / by) * by)
}
export const setShop = (f: FoodState, id: string, amount: number): FoodState => row(f, id, (x) => [{ ...x, amount, unit: x.unit ?? 'piece', ...(x.plan ? { set: true as const } : {}) }])
/** "I always have this at home": off the list now, and the meal plan does not ask for it again. */
export const alwaysHave = (f: FoodState, name: string): FoodState => ({ ...f, pantry: [...(f.pantry ?? []).filter((x) => x.toLowerCase() !== name.toLowerCase()), name.slice(0, 60)].slice(-200), shopping: f.shopping.filter((x) => x.done || x.name.toLowerCase() !== name.toLowerCase()) })
/** What is in the basket comes off the list, and is kept as "what I bought last time". */
export function clearBought(f: FoodState): FoodState {
  const got = f.shopping.filter((x) => x.done && !x.gone).map(({ name, amount, unit }) => ({ name, ...(amount && unit ? { amount, unit } : {}) }))
  return { ...f, ...(got.length ? { bought: got } : {}), shopping: f.shopping.flatMap((x) => (!x.done ? [x] : x.plan ? [{ ...x, gone: true as const }] : [])) }
}
/** The same shopping as last time, without what is on the list already. */
export const buyAgain = (f: FoodState): FoodState => addShopping(f, (f.bought ?? []).filter((x) => !f.shopping.some((y) => !y.done && !y.gone && y.name.toLowerCase() === x.name.toLowerCase())))
