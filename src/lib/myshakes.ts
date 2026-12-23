import type { Amounts } from '../data/shakes'
import type { FavShake, FoodState } from './food'

/** How many times back we look to learn what they usually put in. */
export const TIMES = 5
const near = (a = 0, b = 0) => Math.abs(a - b) < 0.01
export const sameShake = (a: Amounts, b: Amounts): boolean => Object.keys({ ...a, ...b }).every((k) => near(a[k], b[k]))

/** What they usually put in: an amount they used at least 3 of the last 5 times takes the place of the one they saved. */
export function usualOf(x: FavShake): Amounts {
  const last = x.last ?? [], out: Amounts = { ...x.amounts }
  if (last.length < 3) return out
  for (const id of new Set([...Object.keys(x.amounts), ...last.flatMap((a) => Object.keys(a))])) {
    const n = last.map((a) => a[id] ?? 0).find((v, _, all) => all.filter((y) => near(y, v)).length >= 3)
    if (n === undefined) continue
    if (n > 0) out[id] = n
    else delete out[id]
  }
  return out
}
/** They drank it: remember what went in this time. */
export const drankShake = (f: FoodState, id: string, a: Amounts): FoodState => ({ ...f, favs: f.favs.map((x) => (x.id === id ? { ...x, last: [a, ...(x.last ?? [])].slice(0, TIMES) } : x)) })
/** After an undo. */
export const undrank = (f: FoodState, id: string): FoodState => ({ ...f, favs: f.favs.map((x) => { const { last, ...y } = x; return x.id === id && last && last.length > 1 ? { ...y, last: last.slice(1) } : x.id === id ? y : x }) })
/** Save a mix under a name. The same name again gets the new amounts, so nobody ends up with two. */
export function nameShake(f: FoodState, id: string, name: string, a: Amounts, date: string): FoodState {
  const n = name.trim().replace(/\s+/g, ' ').slice(0, 40), old = f.favs.find((x) => x.name.toLowerCase() === n.toLowerCase())
  const x: FavShake = { id: old?.id ?? id, name: n, amounts: a }
  return { ...f, favs: old ? f.favs.map((y) => (y.id === old.id ? x : y)) : [...f.favs, x], shake: { from: x.id, amounts: a, at: date } }
}
