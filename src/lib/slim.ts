import { create } from 'zustand'
import type { SessionLog } from './session'
import { addDays, parseYmd, ymd } from './week'

/** A phone keeps about 5 MB for one website. A hard trainer fills that in 2 years, and then nothing is saved any more.
 *  So a workout that is 8 weeks old drops what only mattered on the day: the order of the blocks and the notes. Every exercise, set, weight, target and rating stays. */
export const SLIM_DAYS = 56
export function slimOld(all: Record<string, SessionLog>, today: string): Record<string, SessionLog> {
  const before = ymd(addDays(parseYmd(today), -SLIM_DAYS))
  // one that ended early still needs its blocks: they say what was left out
  const heavy = (s: SessionLog) => !!s.finishedAt && s.date < before && !s.ended && (!!s.layout || s.exercises.some((e) => e.why !== undefined || e.sugg))
  if (!Object.values(all).some(heavy)) return all
  return Object.fromEntries(Object.entries(all).map(([k, s]) => {
    if (!heavy(s)) return [k, s]
    const { layout: _l, ...rest } = s
    return [k, { ...rest, exercises: s.exercises.map(({ why: _w, sugg: _s, ...e }) => e) }]
  }))
}

/** True while the phone has no room left, so the newest things are not saved. */
export const useRoom = create<{ full: boolean }>(() => ({ full: false }))
/** localStorage that says so when it is full, instead of stopping the button that was tapped. */
export const phoneStorage = (box: Storage) => ({
  getItem: (k: string) => box.getItem(k),
  removeItem: (k: string) => box.removeItem(k),
  setItem: (k: string, v: string) => {
    try { box.setItem(k, v); if (useRoom.getState().full) useRoom.setState({ full: false }) } catch { useRoom.setState({ full: true }) }
  },
})
