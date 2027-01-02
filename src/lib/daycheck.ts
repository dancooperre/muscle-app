import { changeSets, type Layout } from './blocks'
import type { SessionLog } from './session'
import type { Daily } from './trend'
import { isTime } from './freetime'
import { hoursText, nightOf, okHours } from './sleep'
import { cleanDaily } from './tuning'

export type Sleep = 'good' | 'okay' | 'bad'
export type Sore = 'none' | 'some' | 'very'
/** How they feel today. `full` = they want the whole workout anyway. */
export interface DayCheck { /** the day they first filled this in, which can be later than the day it is about */ on?: string; /** when they went to bed the evening before and when they got up, "23:15" */ bed?: string; up?: string; /** hours slept, in halves, or to the minute from a watch */ hours?: number; /** the night came from their watch, not typed */ by?: 'google'; /** they saw a short night of the watch and decided what to do with today */ ok?: true; sleep?: Sleep; sore?: Sore; /** their heart beat faster than normal this morning, and what they decided (lib/heart.ts) */ heart?: 'easy' | 'keep'; full?: boolean }

export const badReason = (c: DayCheck | undefined, age?: number): string | undefined => {
  const short = c?.hours !== undefined && ['short', 'tiny'].includes(nightOf(c.hours, age))
  const why = [short ? `you slept ${hoursText(c!.hours!)}` : c?.sleep === 'bad' && 'you slept badly', c?.sore === 'very' && 'you are very sore', c?.heart === 'easy' && 'your resting heart rate is up'].filter(Boolean)
  return why.length ? why.join(' and ') : undefined
}
/** A short or bad night, or a very sore body makes today's workout one set shorter, unless they want it all. */
export const isBadDay = (c: DayCheck | undefined, age?: number): boolean => !!badReason(c?.by && !c.ok ? { ...c, hours: undefined } : c, age) && !c?.full
/** A watch says the night was short. It changes nothing by itself: the daily check asks first. */
export const asksFirst = (c: DayCheck | undefined, age?: number): boolean => !!c?.by && !c.ok && !c.full && c.hours !== undefined && ['short', 'tiny'].includes(nightOf(c.hours, age))

const MIN = 2
/** One set less for every exercise, one round less for every circuit. Never below 2, and only once per workout. */
export function trimDay(s: SessionLog, l: Layout): { session: SessionLog; layout: Layout } {
  if (s.trimmed) return { session: s, layout: l }
  let r = { session: s, layout: l }
  for (const b of l.blocks) {
    if (b.part !== 'workout' || b.kind === 'timed') continue
    if (b.kind === 'circuit') { if ((b.rounds ?? 1) > MIN) r = changeSets(r.session, r.layout, b.id, -1) } else
      b.items.forEach((it, k) => { if (it.type === 'lift' && r.session.exercises[it.ex].plan.length > MIN) r = changeSets(r.session, r.layout, b.id, -1, k) })
  }
  return { session: { ...r.session, trimmed: true }, layout: r.layout }
}

// ---- measurements -------------------------------------------------------------------------------
export const PARTS = [
  { id: 'chest', label: 'Chest', how: 'Around your chest at the nipples, arms down.' },
  { id: 'arm', label: 'Upper arm', how: 'Around the middle, arm flexed. Always the same arm.' },
  { id: 'thigh', label: 'Thigh', how: 'Around the widest part, standing. Always the same leg.' },
  { id: 'hips', label: 'Hips', how: 'Around the widest part.' },
  { id: 'calf', label: 'Calf', how: 'Around the widest part, standing.' },
  { id: 'shoulders', label: 'Shoulders', how: 'All the way around, arms down.' },
] as const
export type PartId = (typeof PARTS)[number]['id']
export type Measures = Partial<Record<PartId, Daily>>

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
export const cleanMeasures = (v: unknown): Measures => Object.fromEntries(PARTS.flatMap(({ id }) => { const d = isObj(v) ? cleanDaily(v[id], 10, 250) : {}; return Object.keys(d).length ? [[id, d]] : [] }))
export function cleanChecks(v: unknown): Record<string, DayCheck> {
  return Object.fromEntries(Object.entries(isObj(v) ? v : {}).flatMap(([k, c]) => (/^\d{4}-\d{2}-\d{2}$/.test(k) && isObj(c) ? [[k, {
    ...(typeof c.on === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.on) ? { on: c.on } : {}),
    ...(okHours(c.hours) ? { hours: c.hours } : {}), ...(isTime(c.bed) ? { bed: c.bed } : {}), ...(isTime(c.up) ? { up: c.up } : {}), ...(['good', 'okay', 'bad'].includes(c.sleep as string) ? { sleep: c.sleep as Sleep } : {}), ...(['none', 'some', 'very'].includes(c.sore as string) ? { sore: c.sore as Sore } : {}), ...(c.heart === 'easy' || c.heart === 'keep' ? { heart: c.heart as 'easy' | 'keep' } : {}), ...(c.full === true ? { full: true } : {}), ...(c.by === 'google' && okHours(c.hours) ? { by: 'google' as const, ...(c.ok === true ? { ok: true as const } : {}) } : {}),
  }]] : [])))
}
