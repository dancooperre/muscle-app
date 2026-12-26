import { INGREDIENTS, SHAKES, type Amounts } from '../data/shakes'
import { shakeOf } from './defaultshake'
import { addEntry, hadPowder, shakeEntry, type FoodState } from './food'
import { drankShake, sameShake } from './myshakes'
import { capText, inOrder, isPowder, powderIn, powderToday } from './shakes'
import type { Profile } from './types'

// "My shakes" (Dan, December 26, 2026): every shake they made stays, in three folders: Most made, Recent and All shakes.
// It is worked out from the log of every day, nothing new is saved. Ready-made ones from the store have their own list (madeshake.ts).

export const RECENT_SHAKES = 8, MOST_SHAKES = 8
/** This many times, and it counts as one they make a lot. */
const OFTEN = 2
export interface BookShake { id: string; name: string; amounts: Amounts; /** they made it, so it can be deleted */ mine: boolean; times: number; /** when they last had it, 0 = not yet */ last: number }

/** Every shake they saved, the newest first, then ours that they drank. What they can not have is swapped or left out. */
export function shakeBook(f: FoodState, p: Profile): BookShake[] {
  const had = new Map<string, { times: number; last: number }>()
  for (const x of Object.values(f.days).flatMap((d) => d.log)) if (x.kind === 'shake' && !x.food) {
    const h = had.get(x.name) ?? { times: 0, last: 0 }
    had.set(x.name, { times: h.times + 1, last: Math.max(h.last, x.at || 1) })
  }
  const names = new Set(f.favs.map((x) => x.name))
  const item = (id: string, mine: boolean): BookShake[] => { const x = shakeOf(f, id, p); return x && Object.keys(x.amounts).length ? [{ ...x, mine, ...(had.get(x.name) ?? { times: 0, last: 0 }) }] : [] }
  return [...[...f.favs].reverse().flatMap((x) => item(x.id, true)), ...SHAKES.filter((s) => had.has(s.name) && !names.has(s.name)).flatMap((s) => item(s.id, false))]
}
export const mostMade = (l: BookShake[]): BookShake[] => l.filter((x) => x.times >= OFTEN).sort((a, b) => b.times - a.times || b.last - a.last).slice(0, MOST_SHAKES)
export const recentShakes = (l: BookShake[]): BookShake[] => l.filter((x) => x.last > 0).sort((a, b) => b.last - a.last).slice(0, RECENT_SHAKES)

/** A name for a shake they did not name, from what is in it. Never one that is taken. */
export function autoName(f: Pick<FoodState, 'favs'>, a: Amounts, base?: string): string {
  const taken = new Set([...f.favs, ...SHAKES].map((x) => x.name.toLowerCase()))
  const all = Object.keys(inOrder(a)).map((id) => INGREDIENTS[id]), solid = all.filter((x) => !isPowder(x) && x.group !== 'base')
  const words = (solid.length ? solid : all).slice(0, 2).map((x) => x.name.split(',')[0].trim().toLowerCase())
  const two = `${words.join(' and ')} shake`, plain = base ? `My ${base}` : words.length ? (two.length <= 34 ? two : `${words[0].slice(0, 28)} shake`) : 'My shake'
  const name = plain[0].toUpperCase() + plain.slice(1)
  if (!taken.has(name.toLowerCase())) return name
  for (let n = 2; ; n++) if (!taken.has(`${name} ${n}`.toLowerCase())) return `${name} ${n}`
}
/** One of theirs with exactly this in it, so the same mix is not saved twice. */
export const twin = (f: Pick<FoodState, 'favs'>, a: Amounts) => f.favs.find((x) => sameShake(x.amounts, a))

/** "I drank this": it is on the day, and it is today's shake. */
export function drinkShake(f: FoodState, p: Profile, date: string, x: { id: string; name: string; amounts: Amounts }): FoodState {
  const g = addEntry(f, date, shakeEntry(x.name, powderToday(x.amounts, p, hadPowder(f, date))))
  return { ...(g.favs.some((y) => y.id === x.id) ? drankShake(g, x.id, x.amounts) : g), shake: { from: x.id, amounts: x.amounts, at: date } }
}
/** Under 18: why less powder is logged than they put in, or undefined. Ask before `drinkShake`. */
export function lessPowder(f: FoodState, p: Profile, date: string, a: Amounts): string | undefined {
  const had = hadPowder(f, date), left = powderIn(powderToday(a, p, had))
  return powderIn(a) > left ? `Logged with ${left > 0 ? 'less' : 'no'} powder, because you had ${had} ${had === 1 ? 'scoop' : 'scoops'} today. ${capText(p)}` : undefined
}
