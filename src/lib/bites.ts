import { FOODS, type Food } from '../data/foods'
import { modeOf, type LibShake, type Meal } from '../data/library'
import { SNACKS } from '../data/snacks'
import type { FoodDay, FoodEntry, FoodState } from './food'
import { addEntry } from './food'
import { produceIn, suits } from './foods'
import { sizeOf } from './library'
import { dishPiece, pieceName } from './pieces'
import { matchFood } from './recipe'
import { isMinor } from './shakes'
import type { Profile } from './types'

/**
 * Snacks and desserts (Dan, December 24, 2026): one list to pick from, a few good picks, and one tap to log what they
 * had at any time of the day. It goes on the same day as meals and shakes, so everything is added up once.
 */
export type Bite = 'all' | 'snack' | 'dessert'
export const BITES: Record<Bite, string> = { all: 'All', snack: 'Snacks', dessert: 'Desserts' }
/** Sweets that are only half of something else. */
const NOT_ALONE = /^(?:sugar|brown sugar|honey|maple syrup|jam|cocoa powder|syrup|coconut, dried)/i
const FROZEN = /^(?:ice cream|frozen yogurt|pudding|fruit and juice bar)/i
const GOOD = [...new Set([...SNACKS.protein, ...SNACKS.energy, ...SNACKS.light])]
/** A snack, a dessert, or something for a meal. */
export const biteOf = (f: Pick<Food, 'name' | 'cat'>): 'snack' | 'dessert' | 'meal' => (f.cat === 'sweet' && !NOT_ALONE.test(f.name)) || FROZEN.test(f.name) ? 'dessert' : GOOD.includes(f.name) || f.cat === 'snack' || f.cat === 'fruit' || f.cat === 'nuts' ? 'snack' : 'meal'
/** Things to grab without a recipe. What helps most comes first, and what they can not have is left out. */
export function grabList(kind: Bite, p: Profile): Food[] {
  const sweet = FOODS.filter((f) => (f.cat === 'sweet' && !NOT_ALONE.test(f.name)) || FROZEN.test(f.name)), good = GOOD.flatMap((n) => FOODS.find((f) => f.name === n) ?? [])
  const snack = [...good, ...FOODS.filter((f) => f.cat === 'snack' || (f.cat === 'fruit' && f.staple) || (f.cat === 'nuts' && !/butter|seeds?, |, raw/i.test(f.name)))]
  return [...new Set(kind === 'dessert' ? sweet : kind === 'snack' ? snack : [...snack, ...sweet])].filter((f) => suits(f, p))
}

/** What they ate besides the meals and the shake: snacks, desserts and anything extra. */
export const extrasOf = (d: FoodDay): FoodEntry[] => d.log.filter((x) => x.kind !== 'shake')
export const sumOf = (l: readonly Pick<FoodEntry, 'kcal' | 'protein'>[]) => ({ kcal: Math.round(l.reduce((n, x) => n + x.kcal, 0)), protein: Math.round(l.reduce((n, x) => n + x.protein, 0)) })

/** Fruit, vegetables and beans in one serving of a recipe, and their fiber. Foods we do not know add nothing. */
export function plantsIn(d: Pick<Meal, 'items'> & { serves?: number }): { fiber: number; produce: number } {
  let fiber = 0, produce = 0
  for (const [name, , , grams] of d.items ?? []) {
    const f = matchFood(name), n = f ? produceIn(f, grams) : 0
    if (f && n > 0) { produce += n; fiber += ((f.per.fiber ?? 0) * grams) / 100 }
  }
  const s = d.serves ?? 1
  return { fiber: Math.round((fiber / s) * 10) / 10, produce: Math.round((produce / s) * 10) / 10 }
}
/** Put a recipe on the day. Under 18 only the words are kept, with no numbers. */
export function eatDish(f: FoodState, date: string, d: Meal | LibShake, servings: number, p: Pick<Profile, 'age'>): FoodState {
  const meal = 'mins' in d, { one, per } = dishPiece(d), count = Math.round(servings * per * 100) / 100, name = pieceName(d.name, count, one, per), kind = meal ? 'recipe' as const : 'shake' as const
  if (p.age < 18) return addEntry(f, date, { name, kind, kcal: 0, protein: 0, piece: { of: d.name, one, n: count, kcal: 0, protein: 0 } })
  const more = plantsIn(d)
  return addEntry(f, date, { name, kind, kcal: Math.round(d.kcal * servings), protein: Math.round(d.protein * servings), fiber: more.fiber * servings, produce: more.produce * servings, piece: { of: d.name, one, n: count, kcal: d.kcal / per, protein: d.protein / per }, ...(!meal && d.powder ? { powder: servings === 1 ? true as const : servings } : {}) })
}

export interface GoodPick { m: Meal; why: string }
/** Why this one, in a few words. Under 18 and with numbers hidden there are no numbers, and nothing about eating less. */
export function whyBite(m: Meal, p: Profile, hide: boolean): string {
  const mode = modeOf(p.goal), minor = isMinor(p), rich = m.protein >= 14 || (m.protein >= 8 && m.protein * 4 >= m.kcal * 0.28)
  if (rich) return hide ? 'Good for protein' : `${m.protein} g of protein`
  if (!minor && mode === 'cut' && m.kcal <= 240) return 'Light for your goal'
  if ((minor || mode === 'gain') && m.kcal >= 260) return 'Good for energy'
  if (m.mins <= 5) return `Ready in ${m.mins} minutes`
  return m.added !== undefined && m.added <= 6 ? 'Not much added sugar' : 'Fits your plan'
}
/**
 * A few snacks and desserts for right now: what they like, then their goal and how much protein the day still needs.
 * `sorted` is the list from `pickMeals`, so nothing on it is something they can not have. Other ones every day.
 */
export function goodBites(sorted: readonly Meal[], kind: Bite, p: Profile, needProtein: number, day: number, hide: boolean): GoodPick[] {
  const mode = modeOf(p.goal), minor = isMinor(p)
  const best = (k: 'snack' | 'dessert', n: number) => {
    const pool = sorted.filter((m) => sizeOf(m) === k).map((m, i) => ({ m, n: -i * 0.12 + m.protein / (needProtein > 25 || minor ? 5 : 9) + (minor || mode === 'gain' ? Math.min(m.kcal, 420) / 150 : mode === 'cut' ? -m.kcal / 90 : 0) }))
      .sort((a, b) => b.n - a.n).slice(0, Math.max(n, 8)).map((x) => x.m)
    return pool.map((_, i) => pool[(i + day * n) % pool.length]).slice(0, n)
  }
  return (kind === 'all' ? [...best('snack', 2), ...best('dessert', 2)] : best(kind, 4)).map((m) => ({ m, why: whyBite(m, p, hide) }))
}
