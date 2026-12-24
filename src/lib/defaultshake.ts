import { SHAKES, shakeById, type Amounts } from '../data/shakes'
import { usualOf } from './myshakes'
import type { FoodState } from './food'
import { withUsual } from './ownfood'
import { capPowder, personalise } from './shakes'
import type { Profile } from './types'
import { addDays, parseYmd, ymd } from './week'

// A shake for each day (Dan, December 24, 2026). People pick what they want today, and there is no list of old shakes.
// Someone who keeps drinking the same one is asked if it should be their default. The default only starts the day: they can still change it.

/** This many different days in the last week with the same shake, and we ask. */
export const OFTEN = 3
/** One of theirs or one of ours, with the amounts they start with. Undefined when it is gone. */
export function shakeOf(f: FoodState, id: string, p: Profile): { id: string; name: string; amounts: Amounts } | undefined {
  const fav = f.favs.find((x) => x.id === id), ours = shakeById(id)
  if (fav) return { id, name: fav.name, amounts: capPowder(personalise(usualOf(fav), p).amounts, p) }
  return ours && { id, name: ours.name, amounts: capPowder(personalise(withUsual(ours.amounts, f.mine, p), p).amounts, p) }
}
/** Today's shake is this one. Tomorrow starts with the default again. */
export function pickToday(f: FoodState, id: string, p: Profile, date: string): FoodState {
  const x = shakeOf(f, id, p)
  return x ? { ...f, shake: { from: id, amounts: x.amounts, at: date } } : f
}
/** The shake to ask about: 3 days in the last 7, not the default yet, and not turned down in the last 60 days. */
export function askDefault(f: FoodState, date: string): { id: string; name: string; days: number } | undefined {
  const from = ymd(addDays(parseYmd(date), -6)), old = ymd(addDays(parseYmd(date), -60)), n = new Map<string, number>()
  for (const [d, day] of Object.entries(f.days)) if (d >= from && d <= date) for (const name of new Set(day.log.filter((x) => x.kind === 'shake').map((x) => x.name))) n.set(name, (n.get(name) ?? 0) + 1)
  const [best] = [...n].filter(([, days]) => days >= OFTEN).sort((a, b) => b[1] - a[1])
  if (!best) return undefined
  const x = f.favs.find((y) => y.name === best[0]) ?? SHAKES.find((y) => y.name === best[0])
  return x && x.id !== f.main && !((f.seen[`default:${x.id}`] ?? '') > old) ? { id: x.id, name: x.name, days: best[1] } : undefined
}
export const setMain = (f: FoodState, id: string | undefined): FoodState => { const { main: _, ...rest } = f; return id ? { ...rest, main: id } : rest }
export const notDefault = (f: FoodState, id: string, date: string): FoodState => ({ ...f, seen: { ...f.seen, [`default:${id}`]: date } })
