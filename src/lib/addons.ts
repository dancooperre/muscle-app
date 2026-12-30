import { ADDONS, ANYTHING, type AddKind } from '../data/addons'
import { FOODS, type Food } from '../data/foods'
import type { FoodAdd, FoodEntry, FoodState, Nums } from './food'
import { entryFor, powderPart, suits } from './foods'
import { scoopsOf } from './powder'
import { teenLook } from './teenscan'
import type { Profile } from './types'

/**
 * Toppings and add-ons (Dan, December 27, 2026: "after a vague item ask what toppings they had and let them scan each
 * one"). What they add belongs to that one food, so the taco has its cheese, and the day counts everything once.
 */
const BY_NAME = new Map(FOODS.map((f) => [f.name, f]))
/** What we ask about a food. Undefined when its name says enough. */
export const addonsFor = (name: string): AddKind | undefined => ADDONS.find((k) => k.is.test(name))
export const kindFor = (name: string): AddKind => addonsFor(name) ?? ANYTHING
/** Does it ask by itself? */
export const asksFor = (name: string): AddKind | undefined => { const k = addonsFor(name); return k && !k.quiet ? k : undefined }
/** The taps: only what this person can have, and not what is there already. `left`: the scoops they still have today, and we never offer more. */
export const chipsFor = (k: AddKind, p: Profile, have: readonly string[] = [], left = Infinity): { food: Food; grams: number }[] =>
  k.adds.flatMap(([name, grams]) => { const food = BY_NAME.get(name); return food && !have.includes(name) && suits(food, p) && !(p.age < 18 && teenLook(food, p).stop) && scoopsOf(food, grams) <= left ? [{ food, grams }] : [] })
/** Without the words only a food list needs. */
export const shortName = (f: Pick<Food, 'name'>): string => f.name.replace(/, (?:sweetened|unsweetened|dried.*|plain.*|\d+%.*|romaine|iceberg|dry|vanilla|cooked)\b.*$/, '')

// ---- on something that is on the day already ---------------------------------------------------------------
const sum = (l: readonly Nums[]): Nums => l.reduce((a, x) => ({ kcal: a.kcal + x.kcal, protein: a.protein + x.protein, fiber: a.fiber + x.fiber, produce: a.produce + x.produce }), { kcal: 0, protein: 0, fiber: 0, produce: 0 })
export const baseOf = (x: FoodEntry): Nums => x.base ?? { kcal: x.kcal, protein: x.protein, fiber: x.fiber ?? 0, produce: x.produce ?? 0 }
/** Everything together: the food itself, unless they made it from parts, and what was on it. */
export function together(x: FoodEntry): FoodEntry {
  if (!x.adds?.length) { if (!x.base) return x; const { adds: _, base, own: __, ...rest } = x; return { ...rest, ...base } }
  const base = baseOf(x), t = sum([...(x.own ? [] : [base]), ...x.adds])
  return { ...x, base, kcal: Math.round(t.kcal), protein: Math.round(t.protein), fiber: t.fiber, produce: t.produce }
}
const edit = (f: FoodState, date: string, id: string, g: (x: FoodEntry) => FoodEntry): FoodState => (f.days[date] ? { ...f, days: { ...f.days, [date]: { ...f.days[date], log: f.days[date].log.map((x) => (x.id === id ? together(g(x)) : x)) } } } : f)
/** Under 18 only the name is kept, with no numbers. */
export function addOf(food: Food, grams: number, p: Pick<Profile, 'age'>): FoodAdd {
  const e = entryFor(food, grams)
  return { name: food.name, food: food.id, grams, ...powderPart(food, grams), ...(p.age < 18 ? { kcal: 0, protein: 0, fiber: 0, produce: 0 } : { kcal: e.kcal, protein: e.protein, fiber: e.fiber ?? 0, produce: e.produce ?? 0 }) }
}
export const putOn = (f: FoodState, date: string, id: string, a: FoodAdd[]): FoodState => edit(f, date, id, (x) => ({ ...x, base: baseOf(x), adds: [...(x.adds ?? []), ...a].slice(0, 40) }))
export const changeAdd = (f: FoodState, date: string, id: string, k: number, a?: FoodAdd): FoodState => edit(f, date, id, (x) => ({ ...x, adds: (x.adds ?? []).flatMap((y, i) => (i === k ? (a ? [a] : []) : [y])) }))
/** "I made it myself": only what they added counts. */
export const madeIt = (f: FoodState, date: string, id: string, on: boolean): FoodState => edit(f, date, id, ({ own: _, ...x }) => ({ ...x, ...(on ? { own: true as const } : {}) }))
const nameOf = (x: FoodEntry) => x.piece?.of ?? x.name
/** What they had on the same food the last time. */
export function lastAdds(f: FoodState, x: FoodEntry): FoodAdd[] {
  const all = Object.keys(f.days).sort().reverse().flatMap((d) => [...f.days[d].log].reverse())
  return all.find((y) => y.id !== x.id && y.adds?.length && (x.food && y.food ? y.food === x.food : nameOf(y) === nameOf(x)))?.adds ?? []
}
/** Something that was just logged and says too little. After two times "nothing else" we stop asking about that food. */
export const askAbout = (f: FoodState, x: FoodEntry): boolean => (x.kind === 'food' || x.kind === 'drink') && !!(x.food || x.piece) && !x.adds?.length && !!asksFor(nameOf(x)) && (f.plain?.[x.food ?? nameOf(x)] ?? 0) < 2
export function nothingElse(f: FoodState, x: FoodEntry): FoodState { const k = x.food ?? nameOf(x); return { ...f, plain: { ...f.plain, [k]: Math.min(9, (f.plain?.[k] ?? 0) + 1) } } }
export const withText = (l: readonly { name: string }[]): string => { const n = l.map((x) => shortName(x).toLowerCase()); return n.length ? `With ${n.length < 2 ? n[0] : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`}` : '' }
