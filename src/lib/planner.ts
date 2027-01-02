import { cleanOwnDays, type OwnDays } from './ownday'
import { cleanLinks, type CalLink } from './callinks'
import { weekDays, type PlanSource } from './daytarget'
import { isMinor } from './shakes'
import { SPREAD_MAX, extraFor, isEasy, spreadOffer, weekOf } from './fuel'
import { type FoodState } from './food'
import { isTime, type DaySlot } from './freetime'
import { KINDS, type ReminderKind, type ReminderTimes } from './reminders'
import { groupsOfDay, addDays, parseYmd, weekKey, weekdayIndex, ymd, type DayPlan } from './week'
import { overlap } from './restdays'
import { cleanHolidays, type HolidayPrefs } from './holidays'
import { isStarted } from './session'
import type { GroupId } from '../data/moredays'
import { cleanGroups } from './alldays'
import { cleanFile, cleanMine, type CalFile, type MyEvent } from './mycal'
import { cleanNights, cleanStarts, type KeptNight, type SleepStart } from './sleepplan'
import type { Profile } from './types'

/** Reminder times, workout times and the answers to "you missed a workout". */
export interface PlannerState {
  times: Partial<ReminderTimes>
  slots: Record<string, DaySlot>
  /** offers they said no to, so they are not asked again */
  asked: Record<string, string>
  /** the first day with the app: nothing before it can be missed */
  since?: string
  /** weekdays (0 = Monday) with a second workout they asked for */
  doubles?: number[]
  /** extra workouts for a goal: the day, and the id of the goal (goalhelp.ts) */
  boosts?: Record<string, string>
  /** they allowed notifications on this phone */
  push?: boolean
  /** put the workouts in their calendar every time they save the week */
  autoCal?: boolean
  /** work, school, practice and other things they must be on time for */
  starts?: SleepStart[]
  /** nights they saved from their calendar, by the day they wake up */
  nights?: Record<string, KeptNight>
  /** the calendar we made for them in Google Calendar */
  gcal?: string
  /** their own events, typed in */
  mine?: MyEvent[]
  /** their own events, from a Google or Apple Calendar file */
  file?: CalFile
  /** their own calendars, connected with a link */
  links?: CalLink[]
  /** what else of ours is in that calendar, by our own key: their typed events and the food plan of each day */
  gx?: Record<string, { id: string; sig: string }>
  /** kinds of holidays they do not want in the calendar */
  hideDays?: GroupId[]
  /** which holidays are days off, and the ones they train on anyway */
  holidays?: HolidayPrefs
  /** the workouts they typed in for a day: which one is on which day */
  own?: OwnDays
}
const cleanSent = (v: unknown): PlannerState['gx'] => {
  const list = Object.entries(typeof v === 'object' && v !== null ? v : {}).filter((x): x is [string, { id: string; sig: string }] => typeof x[1]?.id === 'string' && typeof x[1]?.sig === 'string')
  return list.length ? Object.fromEntries(list.slice(-400).map(([k, x]) => [k, { id: x.id, sig: x.sig }])) : undefined
}
export const EMPTY_PLANNER: PlannerState = { times: {}, slots: {}, asked: {} }

export interface CatchSource extends PlanSource { planner: PlannerState; food: FoodState; weights: Record<string, number> }
export interface Move { from: string; to: string }
export interface Missed { key: string; days: DayPlan[]; /** in the order they must be saved */ moves: Move[]; title: string; text: string; why: string }

const trains = (d: DayPlan) => d.focus !== 'Rest'
const label = (d: DayPlan) => d.label ?? `${d.focus} workout`
const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const list = (x: string[]) => (x.length < 2 ? (x[0] ?? '') : `${x.slice(0, -1).join(', ')} and ${x[x.length - 1]}`)

/** A workout from earlier this week that was not done, and the best way to still fit it in. */
export function missedWorkout(s: CatchSource, p: Profile, today: string): Missed | undefined {
  const key = weekKey(parseYmd(today)), t = weekdayIndex(parseYmd(today)), { days } = weekDays(s, p, key, today)
  const since = s.planner.since ?? Object.keys(s.weights).sort()[0] ?? today
  const did = (d: DayPlan) => !!d.doneBy || isStarted(s.sessions[d.date])
  const missed = days.filter((d) => d.day < t && trains(d) && !did(d) && d.date >= since)
  if (!missed.length) return undefined
  const id = `missed:${missed[missed.length - 1].date}`
  if (s.planner.asked[id]) return undefined
  const upcoming = days.filter((d) => d.day >= t && trains(d) && !did(d))
  const free = days.filter((d) => d.day >= t && !d.off && !d.busy && !d.spent && !did(d)).map((d) => d.day)
  const trained = days.filter((d) => trains(d) && did(d))

  for (let skip = 0; skip < missed.length; skip++) {
    const back = missed.slice(skip), work = [...back, ...upcoming]
    const to = place(work, free, trained)
    if (!to) continue
    // last one first, so each day is empty before the next workout lands on it
    const moves = work.map((d, k) => ({ from: d.date, to: days[to[k]].date })).filter((m) => m.from !== m.to).reverse()
    // the real planner has the last word: only offer what it will really show
    const after = weekDays({ ...s, moves: withMoves(s.moves, moves) }, p, key, today).days
    if (work.some((d, k) => after[to[k]].focus !== d.focus || after[to[k]].label !== d.label)) continue
    const day = (n: number) => (n === t ? 'today' : NAMES[n])
    const others = upcoming.map((d, k) => ({ d, n: to[back.length + k] })).filter((x) => x.n !== x.d.day)
    return {
      key: id, days: back, moves,
      title: back.length === 1 ? `${NAMES[back[0].day]}'s workout is still open` : `${back.length} workouts are still open`,
      text: `Do ${list(back.map((d, k) => `${back.length > 1 ? `${NAMES[d.day]}'s ` : 'your '}${label(d)} ${n2(day(to[k]))}`))}.${others.length ? ` ${list(others.map((x) => `${x.d.day === t ? "Today's" : `${NAMES[x.d.day]}'s`} workout moves to ${x.n === t ? 'today' : NAMES[x.n]}`))}.` : ''}`,
      why: `We picked the next free day that keeps the same muscles off two days in a row${others.length ? ', and moved the workouts after it to make room' : ''}. Missing a day does no harm, so skipping it is fine too.`,
    }
  }
  return undefined
}
const n2 = (d: string) => (d === 'today' ? d : `on ${d}`)

/** Days for the workouts, in the same order, never the same muscles two days in a row. Moves as little as possible. */
function place(work: DayPlan[], free: number[], trained: DayPlan[]): number[] | undefined {
  let best: { to: number[]; cost: number } | undefined
  const fits = (n: number, d: DayPlan) => !trained.some((x) => Math.abs(x.day - n) === 1 && overlap(groupsOfDay(x), groupsOfDay(d)))
  const go = (k: number, to: number[], cost: number) => {
    if (best && cost >= best.cost) return
    if (k === work.length) { best = { to, cost }; return }
    for (const n of free) {
      const prev = to[k - 1]
      if (prev !== undefined && (n <= prev || (n === prev + 1 && overlap(groupsOfDay(work[k - 1]), groupsOfDay(work[k]))))) continue
      if (fits(n, work[k])) go(k + 1, [...to, n], cost + (n === work[k].day ? 0 : 10 + Math.abs(n - work[k].day)))
    }
  }
  go(0, [], 0)
  return best?.to
}

/** Adds moves in order. A day that moved before is taken out first, so the newest answer counts. */
export function withMoves(moves: Record<string, string>, add: Move[]): Record<string, string> {
  const from = new Set(add.map((m) => m.from))
  return Object.fromEntries([...Object.entries(moves).filter(([k]) => !from.has(k)), ...add.map((m) => [m.from, m.to])])
}

/** The time of day and the calendar event go along with a workout. A shorter length was only for that one day. */
export function moveSlots(slots: Record<string, DaySlot>, m: Move[]): Record<string, DaySlot> {
  const days = new Set(m.flatMap((x) => [x.from, x.to]))
  const out = Object.fromEntries(Object.entries(slots).filter(([d]) => !days.has(d)))
  for (const x of m) if (slots[x.from]) { const { start, eventId } = slots[x.from]; out[x.to] = { start, ...(eventId ? { eventId } : {}) } }
  return out
}

/** Food missed yesterday, added to the next days. The app only asks people who use the meal list. */
export function missedFood(s: CatchSource, p: Profile, today: string): { days: number; kcal: number; unticked: boolean } | undefined {
  if (isMinor(p) || p.goal === 'cut' || extraFor(s.food, today)) return undefined
  const y = ymd(addDays(parseYmd(today), -1)), since = s.planner.since ?? Object.keys(s.weights).sort()[0] ?? today
  if (y < since) return undefined
  const days = weekOf(s.food, y, (d) => weekDays(s, p, weekKey(parseYmd(d)), d).days[weekdayIndex(parseYmd(d))])
  const last = days[days.length - 1]
  if (last.logged) { const o = spreadOffer(s.food, today, last, p); return o && { ...o, unticked: false } }
  if (!days.some((d) => d.logged) || isEasy(s.food, today) || isEasy(s.food, y) || s.food.seen.spread === today) return undefined
  // nothing ticked can also mean they forgot, so never more than one day of the biggest step
  return { days: 1, kcal: SPREAD_MAX, unticked: true }
}

// ---- saved data ----------------------------------------------------------------------------------
type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Obj) : {})
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
/** Old "you missed a workout" answers are dropped. The rest, such as the yearly question, are kept for good. */
function cleanAsked(raw: unknown): Record<string, string> {
  const all = Object.entries(obj(raw)).filter((x): x is [string, string] => isDate(x[1])), missed = all.filter(([k]) => k.startsWith('missed:'))
  return Object.fromEntries([...all.filter(([k]) => !k.startsWith('missed:')).slice(-200), ...missed.slice(-60)])
}
export function cleanPlanner(raw: unknown): PlannerState {
  const own = cleanOwnDays(obj(raw).own)
  const r = obj(raw), starts = cleanStarts(r.starts), nights = cleanNights(r.nights), holidays = cleanHolidays(r.holidays), mine = cleanMine(r.mine), file = cleanFile(r.file), links = cleanLinks(r.links), hideDays = cleanGroups(r.hideDays), gx = cleanSent(r.gx), t = obj(r.times), times: Partial<ReminderTimes> = {}
  for (const k of ['morning', 'shake', 'checkin', 'quietFrom', 'quietTo', 'wake', 'sleep'] as const) if (isTime(t[k])) times[k] = t[k]
  if (typeof t.lead === 'number' && t.lead >= 0 && t.lead <= 180) times.lead = Math.round(t.lead)
  if (Array.isArray(t.on)) times.on = KINDS.filter((k) => (t.on as unknown[]).includes(k)) as ReminderKind[]
  const slots = Object.fromEntries(Object.entries(obj(r.slots)).flatMap(([d, v]) => {
    const x = obj(v)
    return isDate(d) && isTime(x.start) ? [[d, { start: x.start, ...(typeof x.mins === 'number' && x.mins >= 15 && x.mins <= 240 ? { mins: x.mins } : {}), ...(typeof x.eventId === 'string' ? { eventId: x.eventId.slice(0, 200) } : {}), ...(typeof x.synced === 'string' ? { synced: x.synced.slice(0, 300) } : {}), ...(x.usual === true ? { usual: true as const } : {}) }]] : []
  }))
  const boosts = Object.fromEntries(Object.entries(obj(r.boosts)).filter((x): x is [string, string] => isDate(x[0]) && typeof x[1] === 'string').sort(([a], [b]) => (a < b ? -1 : 1)).slice(-60).map(([d, id]) => [d, id.slice(0, 40)]))
  return {
    times, slots, asked: cleanAsked(r.asked), ...(own ? { own } : {}),
    ...(Array.isArray(r.doubles) ? { doubles: [0, 1, 2, 3, 4, 5, 6].filter((d) => (r.doubles as unknown[]).includes(d)) } : {}),
    ...(Object.keys(boosts).length ? { boosts } : {}),
    ...(isDate(r.since) ? { since: r.since } : {}), ...(r.push === true ? { push: true } : {}), ...(r.autoCal === true ? { autoCal: true } : {}),
    ...(starts.length ? { starts } : {}), ...(Object.keys(nights).length ? { nights } : {}), ...(holidays ? { holidays } : {}),
    ...(typeof r.gcal === 'string' && r.gcal ? { gcal: r.gcal.slice(0, 300) } : {}), ...(mine.length ? { mine } : {}), ...(file ? { file } : {}), ...(links.length ? { links } : {}), ...(hideDays.length ? { hideDays } : {}), ...(gx ? { gx } : {}),
  }
}
