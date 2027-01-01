import { AREAS, NEEDS, SPORTS, STAMINA, type Common, type Need, type Position, type Sport } from '../data/sports'
import type { Pattern } from '../data/exercises'
import { weeklyGainRange } from './nutrition'
import type { BodyFocus, Profile } from './types'

/** What their plan puts first: sprints and legs, running, or lifting. Chosen by them, often after looking at their times. */
export type Lead = 'speed' | 'stamina' | 'muscle'
export const isLead = (v: unknown): v is Lead => v === 'speed' || v === 'stamina' || v === 'muscle'
/** What they play. `on`: they said yes to workouts built for it. */
export interface SportPick { id: string; pos: string; /** typed name of a sport that is not in the list */ name?: string; on: boolean; /** in season or off season. Missing: not asked yet */ season?: 'off' | 'in'; /** YYYY-MM-DD: the first game when it is off season, the last one when it is in season */ turn?: string; /** missing: the normal mix for their position */ lead?: Lead }
type P = Partial<Profile>

export const sportOf = (id?: string): Sport | undefined => SPORTS.find((s) => s.id === id)
export function positionOf(pick?: Pick<SportPick, 'id' | 'pos'> | null): { sport: Sport; pos: Position } | undefined {
  const sport = sportOf(pick?.id), pos = sport?.positions.find((x) => x.id === pick?.pos)
  return sport && pos ? { sport, pos } : undefined
}
/** The first letter small, but not in BMX, MMA or a name of a style. */
const small = (s: string) => (/^([A-Z]{2}|CrossFit|Greco|Irish|Latin|Olympic|Nordic|Muay)/.test(s) ? s : `${s.charAt(0).toLowerCase()}${s.slice(1)}`)
/** "Football, linebacker" */
export function sportText(pick?: SportPick | null): string | undefined {
  const x = positionOf(pick)
  if (!x) return undefined
  const name = x.sport.id === 'other' && pick?.name ? pick.name : x.sport.label
  return x.sport.positions.length > 1 ? `${name}, ${small(x.pos.label)}` : name
}
/** The smaller exercises that carry over to running fast. */
const FAST: Pattern[] = ['legCurl', 'glute', 'lunge', 'calf']
/** What the workouts put first, when they said yes. */
export function sportWork(p: P): Pattern[] | undefined {
  const work = p.sport?.on ? positionOf(p.sport)?.pos.work : undefined
  return work && p.sport?.lead === 'speed' ? [...new Set([...FAST, ...work])] : work
}
/** Speed first gives the legs the extra sets, and so does kicking from 14, unless they put something else first. An area they picked themselves always wins. */
export function sportFocus(p: P): BodyFocus | undefined {
  const pos = p.sport?.on ? positionOf(p.sport)?.pos : undefined
  const legs = !!pos && (p.sport?.lead === 'speed' || (!!pos.kicks && !p.sport?.lead && (p.age ?? 0) >= 14))
  return legs && (p.focus ?? 'both') === 'both' ? 'lower' : p.focus
}

/** The sport in our list that goes by the name they typed. */
export function knownAs(name: string | undefined): Sport | undefined {
  const s = name?.trim().toLowerCase() ?? ''
  return s.length < 3 ? undefined : SPORTS.find((x) => x.id !== 'other' && !x.old && (x.label.toLowerCase() === s || x.id === s || x.also?.includes(s)))
}

/** What the picker shows for what they type: the sports by name first, then by a word for them, then by a position ("point guard"). */
export function findSports(text: string): { sport: Sport; /** the position or word that matched, when it is not the name */ by?: string; pos?: string }[] {
  const flat = (w: string) => w.toLowerCase().replace(/[(),/]/g, ' ').replace(/\s+/g, ' ').trim(), s = flat(text)
  if (!s) return []
  const starts = (w: string) => ` ${flat(w)}`.includes(` ${s}`), list = SPORTS.filter((x) => !x.old && x.id !== 'other')
  const name = list.filter((x) => starts(x.label)).map((sport) => ({ sport }))
  const word = list.flatMap((sport) => { const by = sport.also?.find(starts); return by ? [{ sport, by }] : [] })
  const pos = s.length < 3 ? [] : list.flatMap((sport) => { const p = sport.positions.find((x) => !x.old && starts(x.label)); return p ? [{ sport, by: p.label, pos: p.id }] : [] })
  const seen = new Set<string>()
  return [...name, ...word, ...pos].filter((x) => !seen.has(x.sport.id) && !!seen.add(x.sport.id))
}

const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))
export function cleanSport(v: unknown): SportPick | null | undefined {
  if (v === null) return null
  if (typeof v !== 'object') return undefined
  const r = v as Record<string, unknown>, pick = { id: String(r.id), pos: String(r.pos) }
  if (!positionOf(pick)) return undefined
  const name = typeof r.name === 'string' ? r.name.trim().slice(0, 40) : ''
  const season = r.season === 'off' || r.season === 'in' ? r.season : undefined
  return { ...pick, ...(name ? { name } : {}), on: r.on === true, ...(season ? { season, ...(isDay(r.turn) ? { turn: r.turn } : {}) } : {}), ...(isLead(r.lead) ? { lead: r.lead } : {}) }
}

export const NEED_WORD = { 1: 'Helps', 2: 'Matters', 3: 'Matters most' } as const
/** What to work on, most important first. */
export function needsFor(pick: SportPick): { need: Need; label: string; level: 1 | 2 | 3; train: string }[] {
  const x = positionOf(pick)
  if (!x) return []
  return (Object.entries(x.pos.needs) as [Need, 1 | 2 | 3][]).sort((a, b) => b[1] - a[1])
    .map(([need, level]) => ({ need, level, label: NEEDS[need].label, train: need === 'stamina' ? STAMINA[x.sport.stamina] : NEEDS[need].train }))
}
export const areasFor = (pick: SportPick) => (positionOf(pick)?.pos.protect ?? []).map((a) => AREAS[a])

export interface SizeUp { common: Common; /** kg to the low end of what is common. 0 when they are there. */ short: number; /** about how long at the middle of a healthy pace */ months?: number }
/** What players of the same sex usually weigh, next to this person. Adults only, and never for sports with weight classes. */
export function sizeUp(p: P): SizeUp | undefined {
  const x = positionOf(p.sport)
  if (!x || x.sport.classes || p.age === undefined || p.age < 18 || !p.sex || !p.weightKg) return undefined
  const common = x.pos.common?.[p.sex]
  if (!common) return undefined
  const short = Math.max(0, common.kg[0] - p.weightKg)
  if (short < 0.5) return { common, short: 0 }
  // the same share of body weight every week, so it goes on from the weight they have by then
  const g = weeklyGainRange(100), rate = (g.min + g.max) / 200
  return { common, short, months: Math.max(1, Math.round(Math.log(common.kg[0] / p.weightKg) / Math.log(1 + rate) / 4.35)) }
}
