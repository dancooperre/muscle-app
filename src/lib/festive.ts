import { useSyncExternalStore } from 'react'
import type { SeasonId } from '../data/holidays'
import { useStore } from '../store'
import { seasonOn } from './holidays'
import type { Look } from './look'
import { ymd } from './week'

// The holiday look: it comes and goes by itself with the date. `look.festive` false switches it off for good.

let shown: SeasonId | undefined
const ears = new Set<() => void>()
/** Try a look on, until the app is closed or another one is picked. Never saved. */
export function tryOn(id: SeasonId | undefined): void { shown = id; ears.forEach((f) => f()) }
export const onTry = (f: () => void) => { ears.add(f); return () => { ears.delete(f) } }
export const festiveNow = (look: Look, today = ymd(new Date())): SeasonId | undefined => shown ?? (look.festive === false ? undefined : seasonOn(today))

export function useFestive(): { now?: SeasonId; trying?: SeasonId } {
  const look = useStore((s) => s.look), trying = useSyncExternalStore(onTry, () => shown)
  return { now: festiveNow(look), trying }
}
