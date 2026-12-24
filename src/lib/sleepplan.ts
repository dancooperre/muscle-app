import { atTime, isTime, type Span } from './freetime'
import { clock, minsOf } from './dayline'
import { HIGH_START, MIDDLE_START } from '../data/schooltimes'
import { aimFor, FALL_ASLEEP, hhmm, needFor } from './sleep'
import { addDays, parseYmd, weekdayIndex, ymd } from './week'

/**
 * A wake time and bedtime for each night, worked out from what they have to be on time for: work, school, practice, games,
 * their own workout and, when they looked it up, the busy times in their calendar. The same times every day are best
 * (National Sleep Foundation), so a day only moves away from the usual wake time when it has to.
 */
export type StartKind = 'work' | 'school' | 'sport' | 'other'
/** Which sport time it is. School teams often train before school as well as after it. */
export type SportWhen = 'before' | 'after' | 'practice' | 'game'
export interface SleepStart {
  id: string; kind: StartKind; when?: SportWhen
  /** 0 = Monday. Empty when it is on one `date` only, such as a game */
  days: number[]; date?: string
  /** on a break until this day, when it starts again */
  from?: string
  /** the start is typical for schools like theirs, not looked up */
  guess?: true
  start: string; end?: string
  /** minutes from getting up to the start: get ready, eat and get there */
  ready: number
  /** minutes from the end until they can lie in bed */
  home: number
}
/** A bedtime and wake time they saved from their calendar. `bed` is in minutes from midnight before the wake day, so before midnight is below zero. */
export interface KeptNight { bed: number; wake: number }
export const KINDS_FOR = (minor: boolean): { value: StartKind; label: string }[] => {
  const l: { value: StartKind; label: string }[] = [{ value: 'work', label: 'Work' }, { value: 'school', label: 'School' }, { value: 'sport', label: 'Sport' }, { value: 'other', label: 'Something else' }]
  return minor ? [l[1], l[2], l[0], l[3]] : [l[0], l[2], l[1], l[3]]
}
export const START_NAME: Record<StartKind, string> = { work: 'Work', school: 'School', sport: 'Sport', other: 'What you have planned' }
const WHEN_NAME: Record<SportWhen, string> = { before: 'Before-school sport', after: 'After-school sport', practice: 'Practice', game: 'Game' }
export const nameOf = (s: Pick<SleepStart, 'kind' | 'when'>): string => (s.kind === 'sport' && s.when ? WHEN_NAME[s.when] : START_NAME[s.kind])
export const whenFor = (school: boolean): { value: SportWhen; label: string }[] => [...(school ? [{ value: 'before' as const, label: 'Before school' }, { value: 'after' as const, label: 'After school' }] : [{ value: 'practice' as const, label: 'Practice' }]), { value: 'game', label: 'Game' }]
/** What looks wrong with the times, in words. Mostly AM and PM. */
export function timeProblem(s: Pick<SleepStart, 'kind' | 'when' | 'start' | 'end'>, school?: SleepStart): string | undefined {
  if (s.kind !== 'sport' || !isTime(s.start)) return undefined
  if (s.when === 'before' && minsOf(s.start) >= (school ? minsOf(school.start) : 720)) return 'That is not before school. Check AM and PM.'
  if (s.when === 'after' && minsOf(s.start) < (school?.end ? minsOf(school.end) : 720)) return 'That is not after school. Check AM and PM.'
  return undefined
}
/** A usual start for schools like theirs, on 5 minutes, never later than the average. 14 and older is high school. */
export const typicalSchool = (state: string, age: number): string | undefined => { const t = age < 14 ? MIDDLE_START : HIGH_START[state]; return t && hhmm(Math.floor(minsOf(t.padStart(5, '0')) / 5) * 5) }
/** A web search for the bell times of their school. It holds only the words they typed. */
export const bellSearch = (words: string): string => `https://www.google.com/search?q=${encodeURIComponent(`${words.trim()} bell schedule start time`)}`
/** Games that are over are not kept. */
export const stillOn = (l: SleepStart[], today: string): SleepStart[] => l.filter((s) => !s.date || s.date >= today)
export const READY = [15, 30, 45, 60, 75, 90, 120]
const DAY = 1440, READY_CAL = 60, READY_WORKOUT = 45, HOME = 60
/** How much later than usual on a free day: an hour, and 2 for teens (American Thoracic Society). */
export const lieIn = (age = 30): number => (age < 18 ? 120 : 60)

export interface Night {
  /** the day they wake up */
  date: string
  /** minutes from midnight at the start of that day. Before midnight is below zero */
  bed: number; wake: number
  hours: number
  /** less than their age needs */
  short: boolean
  /** they sleep in the daytime after a night shift */
  day?: true
  /** something starts earlier than their usual wake time allows */
  early?: true
  /** something keeps them up past the bedtime they need */
  late?: true
  /** it comes from their calendar */
  cal?: true
  why: string[]
}
export interface NightAsk {
  /** wake days, in order */
  dates: string[]
  wake: string; /** the bedtime they picked for a normal night */ sleep?: string; age?: number; starts?: SleepStart[]
  /** their planned workouts by day */
  workouts?: Record<string, { start: string; mins: number }>
  busy?: Span[]; kept?: Record<string, KeptNight>
}
interface Edge { at: number; why: string; cal?: true }
const dayBefore = (d: string) => ymd(addDays(parseYmd(d), -1))
const minOn = (date: string, ms: number) => Math.round((ms - atTime(date, '00:00')) / 60_000)
const endOf = (s: { start: string; end?: string }): number | undefined => (s.end ? minsOf(s.end) + (minsOf(s.end) <= minsOf(s.start) ? DAY : 0) : undefined)
const on = (s: SleepStart, date: string) => (s.date ? s.date === date : s.days.includes(weekdayIndex(parseYmd(date))) && !(s.from && date < s.from))

/** The latest they can get up that day for each thing. */
function mornings(a: NightAsk, date: string): Edge[] {
  const w = a.workouts?.[date]
  return [
    ...(a.starts ?? []).filter((s) => on(s, date)).map((s) => ({ at: minsOf(s.start) - s.ready, why: `${nameOf(s)} starts at ${clock(minsOf(s.start))}.` })),
    ...(w ? [{ at: minsOf(w.start) - READY_WORKOUT, why: `Your workout starts at ${clock(minsOf(w.start))}.` }] : []),
    // an all-day or overnight block is not something to get up for
    ...(a.busy ?? []).filter((b) => b.end - b.start <= 16 * 3600_000).map((b) => minOn(date, b.start)).filter((m) => m >= 180 && m < DAY).map((m) => ({ at: m - READY_CAL, why: `Your calendar starts at ${clock(m)}.`, cal: true as const })),
  ]
}
/** The earliest they can be in bed after the evening before, in minutes of the wake day. */
function evenings(a: NightAsk, date: string): Edge[] {
  const eve = dayBefore(date), w = a.workouts?.[eve], from = (end: number, home: number) => end + home - DAY
  return [
    ...(a.starts ?? []).filter((s) => on(s, eve)).flatMap((s) => { const e = endOf(s); return e === undefined ? [] : [{ at: from(e, s.home), why: `${nameOf(s)} ends at ${clock(e)}.` }] }),
    ...(w ? [{ at: from(minsOf(w.start) + w.mins, HOME), why: `Your workout ends at ${clock(minsOf(w.start) + w.mins)}.` }] : []),
    ...(a.busy ?? []).filter((b) => b.end - b.start <= 16 * 3600_000 && minOn(eve, b.start) >= 720 && minOn(eve, b.start) < DAY).map((b) => minOn(eve, b.end)).map((m) => ({ at: from(m, HOME), why: `Your calendar ends at ${clock(m)}.`, cal: true as const })),
  ]
}
/** The wake time that fits most days with a fixed start. Undefined without one. */
export function usualNeed(starts: SleepStart[] = []): number | undefined {
  const all = [0, 1, 2, 3, 4, 5, 6].flatMap((d) => { const l = starts.filter((s) => s.days.includes(d)).map((s) => minsOf(s.start) - s.ready); return l.length ? [Math.max(0, Math.min(...l))] : [] })
  const count = (m: number) => all.filter((x) => x === m).length
  return [...all].sort((a, b) => count(b) - count(a) || a - b)[0]
}
const floor15 = (m: number) => Math.floor(m / 15) * 15
export function nightsFor(a: NightAsk): Night[] {
  const usual = minsOf(a.wake), need = usualNeed((a.starts ?? []).filter((s) => !s.from || s.from <= (a.dates[0] ?? ''))), { min, max = 10 } = needFor(a.age)
  // their own bedtime decides how long a night is, but never less than their age needs
  const aim = a.sleep ? Math.min(max * 60 + FALL_ASLEEP, Math.max(min * 60 + FALL_ASLEEP, (usual - minsOf(a.sleep) + DAY) % DAY)) : aimFor(a.age) * 60 + FALL_ASLEEP
  const free = need === undefined ? usual : Math.min(usual, need + lieIn(a.age))
  const make = (date: string, bed: number, wake: number, x: Partial<Night>): Night => { const hours = Math.max(0, Math.round((wake - bed - FALL_ASLEEP) / 30) / 2); return { date, bed, wake, hours, short: hours < min, why: [], ...x } }
  return a.dates.map((date) => {
    const kept = !a.busy && a.kept?.[date]
    if (kept) return make(date, kept.bed, kept.wake, { cal: true, why: ['You saved this night from your calendar.'] })
    const late = evenings(a, date).sort((x, y) => y.at - x.at)[0]
    // home after 4 AM is a night shift: sleep comes after it, in the daytime
    if (late && late.at >= 240) {
      const next = mornings(a, date).filter((m) => m.at > late.at + 180).sort((x, y) => x.at - y.at)[0]
      return make(date, late.at, Math.min(late.at + aim, next?.at ?? Infinity), { day: true, late: true, why: [late.why], ...(late.cal ? { cal: true } : {}) })
    }
    const first = mornings(a, date).filter((m) => m.at > (late?.at ?? -Infinity)).sort((x, y) => x.at - y.at)[0]
    const must = first ? Math.max(0, first.at) : Infinity, base = Math.min(free, must), ideal = floor15(base - aim)
    const isEarly = must < free, isLate = !!late && late.at > ideal, bed = isLate ? late.at : ideal
    // after a late evening they may sleep in a little, when the morning allows it
    const wake = isLate ? Math.max(base, Math.min(must, free + lieIn(a.age), bed + aim)) : base
    return make(date, bed, wake, {
      ...(isEarly ? { early: true } : {}), ...(isLate ? { late: true } : {}), ...((isEarly && first.cal) || (isLate && late.cal) ? { cal: true } : {}),
      why: [...(isLate ? [late.why] : []), ...(must <= free ? [first.why] : [])],
    })
  })
}
/** One thing to do about a night that is not a normal one. */
export function nightTip(n: Night, before?: Night): string | undefined {
  if (n.day) return `Make the room as dark and quiet as you can.${n.short ? ' If you can, nap before the next shift too.' : ''}`
  if (n.short) return n.late ? 'This will be a short night. Dim the lights and skip screens at home, and take a 20 minute nap the next afternoon if you need it.' : 'This will be a short night. A 20 minute nap the next afternoon can help.'
  if (n.late) return 'Dim the lights and skip screens when you get home, so you fall asleep faster.'
  if (before && !before.day && !before.late && before.bed - n.bed >= 45) return 'It is hard to fall asleep much earlier all at once. Start a few nights before, 15 to 30 minutes earlier each night.'
  return undefined
}
/** How steady the week is, in one line. */
export function steadyText(l: Night[]): string {
  const w = l.filter((n) => !n.day).map((n) => n.wake), gap = w.length ? Math.max(...w) - Math.min(...w) : 0
  return l.some((n) => n.day) ? 'With night shifts, try to keep the same sleep hours on all days you work nights.'
    : gap <= 60 ? 'Your wake times stay close together all week. That keeps your body clock steady.'
      : 'Your wake times are far apart this week. The closer together, the easier it is to fall asleep and get up.'
}
/** The bedtimes by evening, for the reminder: minutes from midnight at the start of that evening's day. */
export const bedsByEvening = (l: Night[]): Record<string, number> => Object.fromEntries(l.map((n) => [dayBefore(n.date), n.bed + DAY]))
/** The night that comes next. Until 4 AM that is still the one that is going on. */
export const comingNight = (l: Night[], now: Date): Night | undefined => { const d = ymd(now.getHours() < 4 ? now : addDays(now, 1)); return l.find((n) => n.date === d) }

// ---- what is saved -----------------------------------------------------------------------------------------
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
const num = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi
export function cleanStarts(raw: unknown): SleepStart[] {
  return (Array.isArray(raw) ? raw : []).filter(isObj).flatMap((r) => {
    const days = [0, 1, 2, 3, 4, 5, 6].filter((d) => Array.isArray(r.days) && r.days.includes(d))
    const date = isDay(r.date) ? r.date : undefined
    if (typeof r.id !== 'string' || !(String(r.kind) in START_NAME) || (!days.length && !date) || !isTime(r.start)) return []
    return [{ id: r.id.slice(0, 40), kind: r.kind as StartKind, ...(r.kind === 'sport' && String(r.when) in WHEN_NAME ? { when: r.when as SportWhen } : {}), days: date ? [] : days, ...(date ? { date } : isDay(r.from) ? { from: r.from } : {}), ...(r.guess === true ? { guess: true as const } : {}), start: r.start, ...(isTime(r.end) && r.end !== r.start ? { end: r.end } : {}), ready: num(r.ready, 0, 240) ? r.ready : 60, home: num(r.home, 0, 240) ? r.home : 60 }]
  }).slice(0, 20)
}
export function cleanNights(raw: unknown): Record<string, KeptNight> {
  return Object.fromEntries(Object.entries(isObj(raw) ? raw : {}).flatMap(([d, v]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && isObj(v) && num(v.bed, -DAY, DAY) && num(v.wake, 0, 2 * DAY) && v.wake > v.bed ? [[d, { bed: v.bed, wake: v.wake }]] : []).slice(-14))
}
