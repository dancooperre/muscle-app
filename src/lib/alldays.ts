import type { StickerId } from '../components/Sticker'
import { BIG_COLOR, GROUPS, MORE_DAYS, type GroupId, type MoreDay } from '../data/moredays'
import { HOLIDAY_IDS, holiday } from './holidays'
import { ymd } from './week'

/** A holiday as the calendar shows it. `big` ones have their own look, badge and off day. */
export interface CalDay { id: string; name: string; sticker: StickerId; color: string; note?: string; big?: true }
export const GROUP_IDS = Object.keys(GROUPS) as GroupId[]
const MORE = Object.entries(MORE_DAYS) as [string, MoreDay][]
const years = new Map<string, Record<string, CalDay[]>>()
/** Every holiday of a year by date: the big ones first. */
function yearOf(y: number, hide: readonly GroupId[]): Record<string, CalDay[]> {
  const key = `${y}|${[...hide].sort().join()}`, old = years.get(key)
  if (old) return old
  const out: Record<string, CalDay[]> = {}, put = (d: Date, x: CalDay) => { (out[ymd(d)] ??= []).push(x) }
  for (const id of HOLIDAY_IDS) { const h = holiday(id); put(h.when(y), { id, name: h.name, sticker: h.sticker, color: BIG_COLOR[id], big: true }) }
  for (const [id, m] of MORE) if (!hide.includes(m.group)) for (const d of m.when(y)) put(d, { id, name: m.name, sticker: m.sticker, color: m.color, ...(m.note ? { note: m.note } : {}) })
  years.set(key, out)
  return out
}
export const daysAt = (date: string, hide: readonly GroupId[] = []): CalDay[] => yearOf(Number(date.slice(0, 4)), hide)[date] ?? []
export const cleanGroups = (v: unknown): GroupId[] => (Array.isArray(v) ? GROUP_IDS.filter((g) => v.includes(g)) : [])
