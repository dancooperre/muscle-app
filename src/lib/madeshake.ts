import type { Food } from '../data/foods'
import { finder, mayHave } from './again'
import { addEntry, hadPowder, remember, saveProduct, type FoodState } from './food'
import { entryFor, isLiquid } from './foods'
import { ASK_PARENT } from './ownfood'
import { isPowderFood, isPowderName, scoopsIn, scoopsOf } from './powder'
import { capText, isMinor, powderCap, powderOk } from './shakes'
import { teenLook } from './teenscan'
import type { Profile } from './types'

// "Log already made shake" (Dan, December 25, 2026): a shake from the store, of any brand. They scan it, and it is today's shake.

/** A tub of powder is not a drink yet: it belongs in the shake builder, with the milk and the scoops. */
export const isTub = (f: Pick<Food, 'name'> & Partial<Food>): boolean => (!!f.per && isPowderFood(f as Food)) || /\bpowder(?:ed)?\b|\bdrink mix\b/i.test(f.name) || (isPowderName(f.name) && !/shake|drink|bottle|ready|\bmilk\b/i.test(f.name))
/** Counted as a drink, and one bottle at a time when the pack says how big it is. */
export function asShake(f: Food): Food {
  const x: Food = isLiquid(f) ? f : f.cat === 'dairy' ? { ...f, milky: true } : { ...f, cat: 'drink' }
  const one = x.pack && x.pack >= 150 && x.pack <= 600 ? x.pack : undefined
  if (x.fixed) return x
  if (x.portion === '100 g' || (x.off && x.portion === '1 glass')) return one ? { ...x, portion: '1 bottle', grams: one } : { ...x, portion: '1 glass', grams: 250 }
  return x.portion === '1 serving' && one && Math.abs(one - x.grams) <= 15 ? { ...x, portion: '1 bottle' } : x
}
/** Why someone under 18 can not log this one, or undefined. Adults only get the allergy note. */
export function madeStop(f: Food, grams: number, p: Profile): string | undefined {
  if (!isMinor(p)) return undefined
  return teenLook(f, p).stop ?? (!powderOk(p) && scoopsIn(f, grams) > 0 ? `This shake has a lot of protein. ${ASK_PARENT}` : undefined)
}
/** Under 18: this one goes over the scoops of today. They drank it, so it is logged, and we say what to do with the rest of the day. */
export function overCap(s: FoodState, date: string, f: Food, grams: number, p: Profile): string | undefined {
  const n = scoopsIn(f, grams)
  return n > 0 && hadPowder(s, date) + n > powderCap(p) ? `This is more than your protein shakes for today. ${capText(p)}` : undefined
}
/** The same for any powder or protein drink they scan, search or have again. */
export function overLimit(s: FoodState, date: string, scoops: number, p: Profile): string | undefined {
  return scoops > 0 && hadPowder(s, date) + scoops > powderCap(p) ? `This is more protein powder than your limit for today. ${capText(p)}` : undefined
}
export const overWith = (s: FoodState, date: string, f: Food, grams: number, p: Profile): string | undefined => overLimit(s, date, scoopsOf(f, grams), p)
/** It is today's shake. Under 18 only the words are kept, with no numbers. */
export function drinkMade(s: FoodState, date: string, food: Food, grams: number, p: Pick<Profile, 'age'>, now = Date.now()): FoodState {
  const f = asShake(food), e = entryFor(f, grams), scoops = scoopsIn(f, grams)
  const mine = p.age < 18 ? { ...e, kcal: 0, protein: 0, fiber: undefined, produce: undefined, piece: { ...e.piece!, kcal: 0, protein: 0 } } : e
  return remember(addEntry(saveProduct(s, f), date, { ...mine, kind: 'shake', ...(scoops ? { powder: scoops } : {}) }, now), f.id, grams)
}
/** The products they logged as a shake, the last one first. */
export function madeIds(s: Pick<FoodState, 'days'>): Set<string> {
  const l = Object.values(s.days).flatMap((d) => d.log).filter((x) => x.kind === 'shake' && x.food)
  return new Set(l.sort((a, b) => b.at - a.at).map((x) => x.food!))
}
export function madeBefore(s: FoodState, p: Profile): Food[] {
  const find = finder(s)
  return [...madeIds(s)].flatMap((id) => { const f = find(id); return f && mayHave(f, p) && !madeStop(f, s.usual[id] ?? f.grams, p) ? [f] : [] })
}
