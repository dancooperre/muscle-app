import type { Meal } from '../data/library'
import { BLS, OURS, SHAKE_PRICE, THRIFTY, USDA } from '../data/prices'
import { INGREDIENTS, type Amounts, type Ingredient } from '../data/shakes'
import type { FoodState, ShopItem } from './food'
import type { Profile, Units } from './types'
import { parseYmd, ymd } from './week'

/**
 * What food costs (Dan, December 21, 2026). Every price is an estimate from src/data/prices.ts, until they type in what
 * their own store asks. The weekly limit and how money is this month only change which meals we suggest, never how much
 * they should eat.
 */
/** What they pay: `usd` for `n` of `unit`. `g`: grams that is, when we know. */
export interface OwnPrice { usd: number; n: number; unit: PriceUnit; g?: number }
export type PriceUnit = 'lb' | 'oz' | 'gallon' | 'fl oz' | 'kg' | 'g' | 'l' | 'ml' | 'each'
export type OwnPrices = Record<string, OwnPrice>
export type Feel = 'comfortable' | 'ok' | 'tight' | 'very'
export interface Money { feel: Feel; /** the day they said so */ at: string; /** the budget answer at that time: a newer one there wins */ was?: Profile['budget'] }
export const FEEL: Record<Feel, { label: string; then: string }> = {
  comfortable: { label: 'Comfortable', then: 'Good to hear. We pick meals for taste and your goal, and do not look at the price first.' },
  ok: { label: 'OK', then: 'Got it. Cheaper meals come up a little more often.' },
  tight: { label: 'Tight', then: 'Got it. Cheaper meals come first now: beans, eggs, rice, oats, pasta and chicken.' },
  very: { label: 'Very tight', then: 'Got it. The cheapest meals come first now.' },
}
type Has = Pick<FoodState, 'prices' | 'limit' | 'money'>

// ---- one ingredient --------------------------------------------------------------------------------------------
export const priceKey = (name: string): string => name.replace(/,.*$/, '').trim().toLowerCase()
const BY_NAME = new Map<string, Ingredient>()
/** The shake ingredient with this name on the shopping list. */
export const ingredientOf = (name: string): Ingredient | undefined => {
  if (!BY_NAME.size) for (const id of Object.keys(SHAKE_PRICE)) BY_NAME.set(INGREDIENTS[id].name.toLowerCase(), INGREDIENTS[id])
  return BY_NAME.get(name.trim().toLowerCase())
}
/** The name its price is saved under, so milk for a shake and milk for a meal have one price. */
export const keyOf = (name: string): string => { const i = ingredientOf(name); return i ? SHAKE_PRICE[i.id] : priceKey(name) }
/** Dollars for 100 g by our list. */
export const listed = (key: string): number | undefined => BLS[key] ?? USDA[key] ?? OURS[key]
export const per100 = (key: string, own: OwnPrices = {}): number | undefined => { const o = own[key]; return o?.g ? (o.usd / o.g) * 100 : listed(key) }
const TBSP = 14.7868
/** Grams of an amount on the shopping list or in a shake. `piece`: grams of one, when it is not a shake ingredient. */
export function gramsOf(amount: number, unit: string, i?: Ingredient, piece?: number): number | undefined {
  if (unit === 'g') return amount
  if (unit === 'ml') return amount * (i?.dens ?? 1)
  if (unit === 'tbsp' || unit === 'tsp') return i?.dens ? amount * i.dens * (unit === 'tsp' ? TBSP / 3 : TBSP) : undefined
  const one = i?.each ?? piece
  return one ? amount * one : undefined
}

// ---- a meal, a shake, a list -------------------------------------------------------------------------------------
const NONE: OwnPrices = {}, KEPT = new WeakMap<object, WeakMap<object, number>>()
/** Dollars for one serving. The oldest recipes have no amounts we can add up, so theirs is one estimate for the whole dish. */
export function mealPrice(m: Pick<Meal, 'items'> & { serves?: number; cost?: number }, own: OwnPrices = NONE): number | undefined {
  let kept = KEPT.get(own)
  if (!kept) KEPT.set(own, (kept = new WeakMap()))
  const had = kept.get(m)
  if (had !== undefined) return had
  let sum = 0
  for (const [what, , , grams] of m.items ?? []) { const p = per100(keyOf(what), own); if (p === undefined) return m.cost; sum += (p * grams) / 100 }
  const out = m.items?.length ? sum / (m.serves ?? 1) : m.cost
  if (out !== undefined) kept.set(m, out)
  return out
}
/** Dollars for a shake from the builder. Things we have no price for are left out. */
export const shakePrice = (a: Amounts, own: OwnPrices = NONE): number => Object.entries(a).reduce((sum, [id, n]) => {
  const i = INGREDIENTS[id], key = SHAKE_PRICE[id], g = i && gramsOf(n, i.unit, i), p = key ? per100(key, own) : undefined
  return sum + (g && p ? (g * p) / 100 : 0)
}, 0)
/** Dollars for one line of the shopping list. Undefined when nobody knows. */
export function shopPrice(x: Pick<ShopItem, 'name' | 'amount' | 'unit'>, own: OwnPrices = NONE, piece?: number): number | undefined {
  const key = keyOf(x.name), o = own[key]
  if (!x.amount || !x.unit) return o?.usd
  if (o?.unit === 'each' && x.unit === 'piece') return (o.usd / o.n) * Math.ceil(x.amount)
  const g = gramsOf(x.unit === 'piece' ? Math.ceil(x.amount) : x.amount, x.unit, ingredientOf(x.name), piece), p = per100(key, own)
  return g !== undefined && p !== undefined ? (g * p) / 100 : undefined
}
/** "$2.40" for a meal, "$54" for a week. */
export const usd = (n: number): string => (n >= 20 ? `$${Math.round(n).toLocaleString()}` : `$${n < 0.095 && n > 0 ? '0.10' : (Math.round(n * 10) / 10).toFixed(2)}`)

// ---- the price at their own store ----------------------------------------------------------------------------------
const GRAMS: Partial<Record<PriceUnit, number>> = { lb: 453.592, oz: 28.3495, kg: 1000, g: 1 }, ML: Partial<Record<PriceUnit, number>> = { gallon: 3785.41, 'fl oz': 29.5735, l: 1000, ml: 1 }
export const LIQUID = /milk|drink|broth|\boil\b|vinegar|sauce|juice|coffee/i
/** The measures on a price tag for this food, the most likely one first. */
export function priceUnits(name: string, unit: string | undefined, u: Units): PriceUnit[] {
  const wet = LIQUID.test(name) && !/powder|butter/i.test(name), us: PriceUnit[] = wet ? ['fl oz', 'gallon', 'oz'] : ['lb', 'oz'], eu: PriceUnit[] = wet ? ['l', 'ml', 'g'] : ['kg', 'g'], l = u === 'metric' ? eu : us
  return unit === 'piece' || !unit ? ['each', ...l] : [...l, 'each']
}
export function ownPrice(name: string, dollars: number, n: number, unit: PriceUnit, piece?: number): OwnPrice | undefined {
  if (!(dollars > 0 && dollars <= 1000 && n > 0 && n <= 100000)) return undefined
  const i = ingredientOf(name), one = i?.each ?? piece, wet = i?.dens ?? (/\boil\b/i.test(name) ? 0.92 : 1)
  const g = GRAMS[unit] ? n * GRAMS[unit]! : ML[unit] ? n * ML[unit]! * wet : one ? n * one : undefined
  return { usd: dollars, n, unit, ...(g ? { g } : {}) }
}
export const ownText = (o: OwnPrice): string => `$${o.usd.toFixed(2)} for ${o.n === 1 ? '1' : o.n}${o.unit === 'each' ? '' : ` ${o.unit}`}`

// ---- how much the price counts -----------------------------------------------------------------------------------
const WEIGH: Record<Feel, number> = { comfortable: 0, ok: 0.4, tight: 1.2, very: 2.2 }
/** 0 means the price does not count. What they said this month goes before the quiz answer, until they change that one. */
export const thrift = (p: Partial<Pick<Profile, 'budget'>>, f: Partial<Has> = {}): number => (f.money && f.money.was === p.budget ? WEIGH[f.money.feel] : p.budget === 'low' ? WEIGH.tight : 0)
/** Points for a cheap meal. */
export const cheapPoints = (price: number | undefined, t: number): number => (t && price !== undefined ? Math.max(0, 3.5 - price) * t : 0)
/** The first Sunday of the month `date` is in. */
export function firstSunday(date: string): string { const d = parseYmd(`${date.slice(0, 8)}01`); d.setDate(1 + ((7 - d.getDay()) % 7)); return ymd(d) }
/** The money question comes on the first Sunday of the month, or at the next check-in when they missed it. */
export function moneyDue(today: string, m?: Money): boolean {
  const first = firstSunday(today)
  if (today < first) return false
  return m ? m.at < first : Number(today.slice(8)) <= Number(first.slice(8)) + 6
}
/** What the USDA says food costs at the least for someone of this age and sex, dollars a week. */
export const thriftyPlan = (p: Pick<Profile, 'age' | 'sex'>): number => { const r = THRIFTY.find((x) => p.age <= x[0])!; return Math.round(p.sex === 'female' ? r[2] : r[1]) }
export const MAX_LIMIT = 2000

// ---- saved data ------------------------------------------------------------------------------------------------
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const num = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= max
const UNITS: PriceUnit[] = ['lb', 'oz', 'gallon', 'fl oz', 'kg', 'g', 'l', 'ml', 'each']
export function cleanMoney(v: Record<string, unknown>): Has {
  const prices = Object.fromEntries(Object.entries(isObj(v.prices) ? v.prices : {}).filter(([k, x]) => k !== '__proto__' && k.length <= 80 && isObj(x) && num(x.usd, 1000) && num(x.n, 100000) && UNITS.includes(x.unit as PriceUnit)).slice(-500)
    .map(([k, x]) => { const o = x as unknown as OwnPrice; return [k, { usd: o.usd, n: o.n, unit: o.unit, ...(num(o.g, 1e8) ? { g: o.g } : {}) }] }))
  const m = v.money
  return {
    ...(Object.keys(prices).length ? { prices } : {}), ...(num(v.limit, MAX_LIMIT) ? { limit: v.limit } : {}),
    ...(isObj(m) && typeof m.feel === 'string' && m.feel in FEEL && typeof m.at === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(m.at) ? { money: { feel: m.feel as Feel, at: m.at, ...(['low', 'medium', 'high'].includes(m.was as string) ? { was: m.was as Profile['budget'] } : {}) } } : {}),
  }
}
