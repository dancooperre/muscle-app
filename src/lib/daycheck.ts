import { changeSets, type Layout } from './blocks'
import type { SessionLog } from './session'
import type { Daily } from './trend'
import { cleanDaily } from './tuning'
import { addDays, parseYmd, weekKey, ymd } from './week'

export type Sleep = 'good' | 'okay' | 'bad'
export type Sore = 'none' | 'some' | 'very'
/** How they feel today. `full` = they want the whole workout anyway. */
export interface DayCheck { sleep?: Sleep; sore?: Sore; full?: boolean }

export const badReason = (c: DayCheck | undefined): string | undefined => {
  const why = [c?.sleep === 'bad' && 'you slept badly', c?.sore === 'very' && 'you are very sore'].filter(Boolean)
  return why.length ? why.join(' and ') : undefined
}
/** A bad night or a very sore body makes today's workout one set shorter, unless they want it all. */
export const isBadDay = (c: DayCheck | undefined): boolean => !!badReason(c) && !c?.full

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

// ---- streaks ------------------------------------------------------------------------------------
export interface Streak { workouts: number; /** weeks in a row with at least one workout */ weeks: number; best: number }
/** Counted in weeks, so rest days never break it. This week only counts once there is a workout, and never against anyone. */
export function streak(dates: string[], today: string): Streak {
  const keys = new Set(dates.map((d) => weekKey(parseYmd(d))))
  const prev = (k: string) => ymd(addDays(parseYmd(k), -7))
  const run = (from: string) => { let n = 0; for (let k = from; keys.has(k); k = prev(k)) n++; return n }
  const now = weekKey(parseYmd(today))
  return { workouts: new Set(dates).size, weeks: run(keys.has(now) ? now : prev(now)), best: Math.max(0, ...[...keys].map(run)) }
}
export function streakText(s: Streak): string {
  if (!s.workouts) return 'Your first workout starts the count.'
  if (s.weeks >= 2) return `You trained ${s.weeks} weeks in a row.`
  return s.weeks === 1 ? 'You trained this week or last week. Nice.' : 'Good to see you. Every workout you did still counts.'
}

// ---- measurements -------------------------------------------------------------------------------
export const PARTS = [
  { id: 'chest', label: 'Chest', how: 'Around the widest part, arms down.' },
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
    ...(['good', 'okay', 'bad'].includes(c.sleep as string) ? { sleep: c.sleep as Sleep } : {}), ...(['none', 'some', 'very'].includes(c.sore as string) ? { sore: c.sore as Sore } : {}), ...(c.full === true ? { full: true } : {}),
  }]] : [])))
}
