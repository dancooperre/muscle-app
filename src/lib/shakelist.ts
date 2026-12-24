import type { LibShake } from '../data/library'
import { INGREDIENTS, type Amounts } from '../data/shakes'
import type { FoodState } from './food'
import { shakeToday } from './again'
import { match, shakeFor, type Taste } from './library'
import { orderShakes, personalise, totals } from './shakes'
import type { Profile } from './types'

/** One card under Shakes in Meals: a shake they named, one of ours for the shake builder, or one with a whole recipe. */
export interface ShakeItem {
  id: string; name: string; kcal: number; protein: number
  /** what it says under the name */
  say: string
  /** the page it opens */
  to: string
  /** the one with a whole recipe */
  recipe?: LibShake
}
/** The id of one of our own shakes in the stars and the hidden list, where meals and recipes live too. */
export const MIX = 'mix-'
/** Every shake for this person: theirs first, then ours with the best one on top, then the recipes. A star moves one up. */
export function shakeList(p: Profile, food: Pick<FoodState, 'favs'>, recipes: readonly LibShake[], best: string, t: Pick<Taste, 'likes' | 'hidden'>, f: { q?: string; liked?: boolean } = {}): ShakeItem[] {
  const mixed = (id: string, name: string, say: string, to: string, a: Amounts) => { const m = totals(a); return { item: { id, name, say, to, kcal: Math.round(m.kcal), protein: m.protein }, lines: Object.keys(a).flatMap((k) => INGREDIENTS[k]?.name ?? []) } }
  const all: { item: ShakeItem; lines: string[] }[] = [
    ...food.favs.map((x) => mixed(x.id, x.name, 'Your shake', `/shake?my=${x.id}`, shakeToday(x, p))),
    ...orderShakes(p, best).map((s) => mixed(MIX + s.id, s.name, s.id === best ? 'Best for you' : s.best, `/shake?mix=${s.id}`, personalise(s.amounts, p).amounts)),
    ...recipes.flatMap((s) => shakeFor(s, p) ?? []).map((s) => ({ item: { id: s.id, name: s.name, say: 'Shake recipe', to: `/meals?r=${s.id}`, kcal: s.kcal, protein: s.protein, recipe: s }, lines: s.items?.map((i) => i[0]) ?? s.lines ?? [] })),
  ]
  const q = f.q?.trim()
  return all.flatMap(({ item, lines }, i) => {
    if (t.hidden.includes(item.id) || (f.liked && !t.likes.includes(item.id))) return []
    const hit = q ? match({ name: `${item.name} shake smoothie`, lines }, q) : 0
    return q && !hit ? [] : [{ item, n: hit * 20 + (t.likes.includes(item.id) ? 6 : 0), i }]
  }).sort((a, b) => b.n - a.n || a.i - b.i).map((x) => x.item)
}
